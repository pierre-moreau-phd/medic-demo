"use client";

import dynamic from "next/dynamic";
import { Download, Loader2 } from "lucide-react";
import type { ReactElement } from "react";
import { Button } from "./ui/button";

// react-pdf is heavy + browser-only ; dynamic import keeps the modal mount fast
const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((m) => m.PDFDownloadLink),
  {
    ssr: false,
    loading: () => (
      <Button size="sm" disabled>
        <Loader2 className="h-4 w-4 animate-spin" />
        PDF…
      </Button>
    ),
  },
);

type Props = {
  document: ReactElement;
  fileName: string;
  label?: string;
};

export function PdfDownloadButton({ document, fileName, label = "PDF" }: Props) {
  return (
    <PDFDownloadLink document={document as ReactElement<never>} fileName={fileName}>
      {({ loading, error }) => (
        <Button
          size="sm"
          variant="default"
          disabled={loading || !!error}
          asChild
        >
          <span>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {loading ? "Génération…" : label}
          </span>
        </Button>
      )}
    </PDFDownloadLink>
  );
}
