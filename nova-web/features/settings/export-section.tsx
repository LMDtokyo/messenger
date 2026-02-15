"use client";

import { SectionHeading } from "@shared/ui/section-heading";
import { Download } from "lucide-react";
import { ExportTool } from "./export-tool";

export function ExportSection() {
  return (
    <div>
      <SectionHeading title="Экспорт данных" icon={Download} />
      <ExportTool />
    </div>
  );
}
