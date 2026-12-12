import { ToolCardLink } from "@/components/tool-card-link";
import { ToolIcon } from "@/components/tool-icon";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { getTranslations } from "next-intl/server";
import { categories, getToolsByCategory } from "@/lib/tools/registry";
import type { ToolCategory } from "@/lib/tools/types";

export const metadata = {
  title: "全部工具",
  description: "瀏覽所有 Developer Tools。",
};

export default async function ToolsPage() {
  const t = await getTranslations("common");
  const tc = await getTranslations("category");
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-3xl font-semibold">{t("allTools")}</h1>
      <Accordion multiple className="min-w-0">
        {(Object.keys(categories) as ToolCategory[]).map((category) => {
          const categoryTools = getToolsByCategory(category);
          if (!categoryTools.length) return null;
          return (
            <AccordionItem key={category} value={category}>
              <AccordionTrigger className="items-center gap-3 py-5 hover:no-underline">
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&>svg]:size-5"
                  >
                    <ToolIcon category={category} />
                  </span>
                  <span className="text-base font-semibold">
                    {tc(`${category}.name`)}
                  </span>
                  <Badge variant="secondary">{categoryTools.length}</Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {categoryTools.map((tool) => (
                    <ToolCardLink
                      key={tool.slug}
                      href={`/tools/${tool.slug}`}
                      title={tool.name}
                      titleKey={tool.slug}
                      description={tool.description}
                      descriptionKey={tool.slug}
                    />
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
