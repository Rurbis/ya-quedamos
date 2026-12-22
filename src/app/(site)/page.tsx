import type { Metadata } from "next";
import { Features } from "@/components/landing/features";
import { ForWhom } from "@/components/landing/for-whom";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Promises } from "@/components/landing/promises";
import { Questions } from "@/components/landing/questions";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Start } from "@/components/landing/start";

export const metadata: Metadata = {
  title: "Ya Quedamos: divide gastos con tus amigos, gratis",
  alternates: { canonical: "/" },
};

/** The landing page (SPEC-landing §4). Each section is a claim and its proof. */
export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <HowItWorks />
        <Features />
        <ForWhom />
        <Promises />
        <Questions />
        <Start />
      </main>
      <SiteFooter />
    </>
  );
}
