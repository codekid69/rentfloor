import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon: the brass key tag on slate, same drawing as icon.svg. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1c2430" }}>
        <svg width="132" height="132" viewBox="4 4 24 24">
          <path d="M8.5 6.5h10.2l5.8 5.8v12.7a1.5 1.5 0 0 1-1.5 1.5H8.5A1.5 1.5 0 0 1 7 25V8a1.5 1.5 0 0 1 1.5-1.5Z" fill="#a87b23" />
          <circle cx="18.4" cy="12" r="2.1" fill="#1c2430" />
          <path d="M11 18.5h8.5M11 22h5" stroke="#1c2430" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
