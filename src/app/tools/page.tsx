import type { Metadata } from "next";
import { ToolsScreen } from "@/components/tools/tools-screen";
import { Page, PageTitle } from "@/components/shell/page";
import { copy } from "@/lib/copy";

export const metadata: Metadata = { title: copy.home.tools.title };

export default function Page_() {
  return (
    <Page>
      <PageTitle title={copy.tools.title} intro={copy.tools.intro} />
      <ToolsScreen />
    </Page>
  );
}
