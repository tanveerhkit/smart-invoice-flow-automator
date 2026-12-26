/**
 * Generates an importable Microsoft Power Automate Cloud Flow definition (WDL)
 * for Smart Invoice Triage & Approval Routing.
 */

export function buildCloudFlowDefinition() {
  return {
    properties: {
      connectionReferences: {
        shared_office365: {
          api: { name: "shared_office365" },
          connection: { connectionReferenceLogicalName: "sit_sharedoffice365" },
        },
        shared_commondataserviceforapps: {
          api: { name: "shared_commondataserviceforapps" },
          connection: { connectionReferenceLogicalName: "sit_shareddataverse" },
        },
        shared_excelonlinebusiness: {
          api: { name: "shared_excelonlinebusiness" },
          connection: { connectionReferenceLogicalName: "sit_sharedexcel" },
        },
        shared_approvals: {
          api: { name: "shared_approvals" },
          connection: { connectionReferenceLogicalName: "sit_sharedapprovals" },
        },
        shared_teams: {
          api: { name: "shared_teams" },
          connection: { connectionReferenceLogicalName: "sit_sharedteams" },
        },
      },
      definition: {
        $schema: "https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#",
        contentVersion: "1.0.0.0",
        parameters: {
          $connections: { defaultValue: {}, type: "Object" },
          sit_HighValueThreshold: { defaultValue: 2500, type: "Float" },
          sit_MinConfidence: { defaultValue: 0.8, type: "Float" },
        },
        triggers: {
          When_a_new_email_arrives_V3: {
            type: "OpenApiConnectionNotification",
            inputs: {
              host: {
                connectionName: "shared_office365",
                operationId: "OnNewEmailV3",
                apiId: "/providers/Microsoft.PowerApps/apis/shared_office365",
              },
              parameters: {
                folderPath: "Inbox/Invoices",
                includeAttachments: true,
                onlyWithAttachment: true,
              },
            },
          },
        },
        actions: {
          Filter_PDF_Attachments: {
            type: "Query",
            inputs: {
              from: "@triggerOutputs()?['body/attachments']",
              where: "@and(not(equals(item()?['isInline'], true)), endsWith(toLower(string(item()?['name'])), '.pdf'))",
            },
            runAfter: {},
          },
          Check_Has_PDFs: {
            type: "If",
            expression: {
              greater: ["@length(body('Filter_PDF_Attachments'))", 0],
            },
            runAfter: { Filter_PDF_Attachments: ["Succeeded"] },
            actions: {
              For_Each_PDF: {
                type: "Foreach",
                foreach: "@body('Filter_PDF_Attachments')",
                runtimeConfiguration: { concurrency: { repetitions: 1 } },
                actions: {
                  Extract_Invoice_Fields: {
                    type: "OpenApiConnection",
                    inputs: {
                      host: {
                        connectionName: "shared_commondataserviceforapps",
                        operationId: "PredictV2",
                        apiId: "/providers/Microsoft.PowerApps/apis/shared_commondataserviceforapps",
                      },
                      parameters: {
                        modelId: "prebuilt-invoice",
                        "item/mimeType": "application/pdf",
                        "item/base64Encoded": "@items('For_Each_PDF')?['contentBytes']",
                      },
                    },
                  },
                  Evaluate_And_Route: {
                    type: "Scope",
                    runAfter: { Extract_Invoice_Fields: ["Succeeded"] },
                    actions: {
                      Append_Ledger_Row: {
                        type: "OpenApiConnection",
                        inputs: {
                          host: {
                            connectionName: "shared_excelonlinebusiness",
                            operationId: "AddRowV2",
                            apiId: "/providers/Microsoft.PowerApps/apis/shared_excelonlinebusiness",
                          },
                          parameters: {
                            table: "InvoiceLedger",
                          },
                        },
                      },
                      Create_Tiered_Approval: {
                        type: "OpenApiConnectionWebhook",
                        runAfter: { Append_Ledger_Row: ["Succeeded"] },
                        inputs: {
                          host: {
                            connectionName: "shared_approvals",
                            operationId: "StartAndWaitForAnApproval",
                            apiId: "/providers/Microsoft.PowerApps/apis/shared_approvals",
                          },
                          parameters: {
                            approvalType: "Basic",
                            title: "@concat('Invoice Approval: ', items('For_Each_PDF')?['name'])",
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            else: {
              actions: {
                Post_No_PDF_Notice: {
                  type: "OpenApiConnection",
                  inputs: {
                    host: {
                      connectionName: "shared_teams",
                      operationId: "PostMessageToConversation",
                      apiId: "/providers/Microsoft.PowerApps/apis/shared_teams",
                    },
                    parameters: {
                      poster: "Flow bot",
                      location: "Channel",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    schemaVersion: "1.0.0.0",
  };
}
