import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Phoenix Slides",
  description: "템플릿 참조 + AI 이미지 생성으로 완성하는 슬라이드 · Phoenix AI"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
