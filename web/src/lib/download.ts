import JSZip from "jszip";

export function downloadFile(filename: string, content: string, mime = "text/plain"): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadZip(zipName: string, files: Record<string, string>): Promise<void> {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) zip.file(name, content);
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Open the resume HTML in a new tab so the user can Print → Save as PDF. */
export function printResume(html: string): void {
  const win = window.open("", "_blank");
  if (!win) {
    alert("Your browser blocked the pop-up. Allow pop-ups for this site, then try Print to PDF again.");
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  // Give the new tab a moment to render before opening print.
  setTimeout(() => win.print(), 400);
}
