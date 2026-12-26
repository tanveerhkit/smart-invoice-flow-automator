import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildCloudFlowDefinition } from "../src/flow-blueprint.mjs";
import { createZipArchive } from "../src/zip-writer.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SOLUTION_DIR = path.join(ROOT, "solution");
const DIST_DIR = path.join(ROOT, "dist");

const CONTENT_TYPES_XML = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/octet-stream" />
  <Default Extension="json" ContentType="application/octet-stream" />
</Types>
`;

const SOLUTION_XML = `<?xml version="1.0" encoding="utf-8"?>
<ImportExportXml version="9.2.25011.174" SolutionPackageVersion="9.2" languagecode="1033" generatedBy="CrmLive" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <SolutionManifest>
    <UniqueName>SmartInvoiceTriage</UniqueName>
    <LocalizedNames>
      <LocalizedName description="Smart Invoice Triage" languagecode="1033" />
    </LocalizedNames>
    <Descriptions>
      <Description description="Automated vendor invoice extraction, reconciliation, and approval routing flow." languagecode="1033" />
    </Descriptions>
    <Version>1.0.0.0</Version>
    <Managed>0</Managed>
    <Publisher>
      <UniqueName>tanveerhkit</UniqueName>
      <LocalizedNames>
        <LocalizedName description="Tanveer Hussain Khan" languagecode="1033" />
      </LocalizedNames>
      <CustomizationPrefix>sit</CustomizationPrefix>
      <CustomizationOptionValuePrefix>52100</CustomizationOptionValuePrefix>
    </Publisher>
    <RootComponents>
      <RootComponent type="29" id="{a1f82c10-5c3a-4b2a-91d4-100000000001}" behavior="0" />
    </RootComponents>
  </SolutionManifest>
</ImportExportXml>
`;

const CUSTOMIZATIONS_XML = `<?xml version="1.0" encoding="utf-8"?>
<ImportExportXml xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Workflows>
    <Workflow WorkflowId="{a1f82c10-5c3a-4b2a-91d4-100000000001}" Name="Smart Invoice Triage">
      <JsonFileName>/Workflows/SmartInvoiceTriage-a1f82c10-5c3a-4b2a-91d4-100000000001.json</JsonFileName>
      <Type>1</Type>
      <Category>5</Category>
      <Mode>0</Mode>
      <Scope>4</Scope>
      <StateCode>1</StateCode>
      <StatusCode>2</StatusCode>
      <PrimaryEntity>none</PrimaryEntity>
      <LocalizedNames>
        <LocalizedName languagecode="1033" description="Smart Invoice Triage" />
      </LocalizedNames>
    </Workflow>
  </Workflows>
</ImportExportXml>
`;

export function buildSolutionPackage() {
  const flowJson = JSON.stringify(buildCloudFlowDefinition(), null, 2);
  const files = [
    { name: "[Content_Types].xml", content: CONTENT_TYPES_XML },
    { name: "solution.xml", content: SOLUTION_XML },
    { name: "customizations.xml", content: CUSTOMIZATIONS_XML },
    {
      name: "Workflows/SmartInvoiceTriage-a1f82c10-5c3a-4b2a-91d4-100000000001.json",
      content: flowJson,
    },
  ];

  fs.mkdirSync(path.join(SOLUTION_DIR, "Workflows"), { recursive: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  for (const file of files) {
    fs.writeFileSync(path.join(SOLUTION_DIR, file.name), file.content, "utf8");
  }

  const zipBuffer = createZipArchive(files);
  const zipPath = path.join(DIST_DIR, "SmartInvoiceTriage_1_0_0_0.zip");
  fs.writeFileSync(zipPath, zipBuffer);
  return { zipPath, sizeBytes: zipBuffer.length };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("build-solution.mjs")) {
  const res = buildSolutionPackage();
  console.log(`Built Power Platform solution package: ${res.zipPath} (${res.sizeBytes} bytes)`);
}
