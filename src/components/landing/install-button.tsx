"use client";

import { Download } from "lucide-react";
import { InstallApp } from "@/components/install/install-app";
import { Button } from "@/components/ui/button";

/** Under the form that ends the page, only where the app can be installed. */
export function InstallButton() {
  return (
    <InstallApp>
      {(start) => (
        <div className="mt-5 flex justify-center">
          <Button variant="onBrand" size="sm" icon={<Download />} onClick={start}>
            Instalar la app
          </Button>
        </div>
      )}
    </InstallApp>
  );
}
