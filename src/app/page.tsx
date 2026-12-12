import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Braces,
  Workflow,
  Files,
  Monitor,
  Server,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const t = useTranslations("home");
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 md:gap-14">
      <header className="border-b py-6 pb-10 md:py-10">
        <Badge variant="outline">{t("localFirst")}</Badge>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight md:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-muted-foreground md:text-lg">
          {t("description")}
        </p>
        <Button className="mt-6" render={<Link href="/tools" />}>
          {t("start")}
          <ArrowRight aria-hidden="true" />
        </Button>
      </header>
      <section aria-labelledby="intro-title" className="grid gap-7">
        <div>
          <h2 id="intro-title" className="text-xl font-semibold md:text-2xl">
            {t("introTitle")}
          </h2>
          <p className="mt-2 max-w-3xl leading-7 text-muted-foreground">
            {t("introDescription")}
          </p>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          {[
            { key: "data", icon: Braces },
            { key: "visual", icon: Workflow },
            { key: "files", icon: Files },
          ].map(({ key, icon: Icon }) => (
            <article key={key} className="min-w-0">
              <span className="mb-4 flex size-10 items-center justify-center rounded-lg bg-muted">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <h3 className="font-semibold">{t(`${key}Title`)}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {t(`${key}Description`)}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section
        aria-labelledby="privacy-title"
        className="grid gap-7 rounded-xl border bg-muted/20 p-6 md:grid-cols-[1fr_1.4fr] md:gap-10 md:p-8"
      >
        <div>
          <h2 id="privacy-title" className="text-xl font-semibold">
            {t("privacyTitle")}
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {t("privacyDescription")}
          </p>
        </div>
        <div className="grid gap-6">
          {[
            { key: "local", icon: Monitor },
            { key: "server", icon: Server },
          ].map(({ key, icon: Icon }) => (
            <div key={key} className="flex gap-3">
              <Icon
                aria-hidden="true"
                className="mt-1 size-5 shrink-0 text-muted-foreground"
              />
              <div>
                <h3 className="text-sm font-semibold">{t(`${key}Title`)}</h3>
                <p className="mt-1 text-sm leading-7 text-muted-foreground">
                  {t(`${key}Description`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="steps-title" className="grid gap-6 pb-4">
        <h2 id="steps-title" className="text-xl font-semibold md:text-2xl">
          {t("stepsTitle")}
        </h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {["choose", "input", "result"].map((key, index) => (
            <li key={key} className="border-t pt-5">
              <span
                aria-hidden="true"
                className="text-sm font-medium text-muted-foreground"
              >
                0{index + 1}
              </span>
              <h3 className="mt-3 font-semibold">{t(`${key}Title`)}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {t(`${key}Description`)}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
