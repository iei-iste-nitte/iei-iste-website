import { jsPDF } from "jspdf";

// Loads the logo picture from the public folder.
const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the certificate logo."));
    img.src = src;
  });

export async function downloadCertificate(name: string, event: string, date: string | null) {
  const logos = await loadImage("/certificate-logos.jpg");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" }); // 297 x 210 mm
  const center = 297 / 2;

  // Writes one centred line, shrinking long text so it fits the page.
  const line = (text: string, y: number, size: number, style = "normal") => {
    pdf.setFont("times", style).setFontSize(size);
    const width = pdf.getTextWidth(text);
    if (width > 250) pdf.setFontSize((size * 250) / width);
    pdf.text(text, center, y, { align: "center" });
  };

  pdf.setDrawColor(16, 24, 96).setTextColor(16, 24, 96);
  pdf.setLineWidth(2).rect(8, 8, 281, 194);
  pdf.setLineWidth(0.5).rect(12, 12, 273, 186);

  const logoHeight = 45;
  const logoWidth = (logos.width / logos.height) * logoHeight;
  pdf.addImage(logos, "JPEG", center - logoWidth / 2, 20, logoWidth, logoHeight);

  line("CERTIFICATE OF PARTICIPATION", 87, 28, "bold");
  line("This is to certify that", 103, 15);
  line(name, 120, 32, "bolditalic");
  line("participated in", 135, 15);
  line(event, 149, 22, "bold");
  if (date) line(`held on ${new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`, 161, 14);
  line("IEI × ISTE NITTE", 185, 16, "bold");

  pdf.save(`${event} certificate.pdf`.replace(/[\\/:*?"<>|]/g, "-"));
}