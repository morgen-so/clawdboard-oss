import type { ReactNode } from "react";

export function ChartCard({ children }: { children: ReactNode }) {
  return (
    <div className="panel p-5 sm:p-6">
      {children}
    </div>
  );
}
