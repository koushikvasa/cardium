import "./globals.css";

export const metadata = {
  title: "Cardium — AI Pacemaker Intelligence",
  description: "Intelligence at the heart of every device",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" style={{ height: '100%' }}>
      <body style={{ margin: 0, height: '100%' }}>{children}</body>
    </html>
  );
}
