import { Page } from "@/components/app/page"

import { ScenarioWorkbench } from "./scenario-workbench"

export const dynamic = "force-dynamic"
export const metadata = { title: "Scenarios · Fillrate" }

export default function ScenariosPage() {
  return (
    <Page>
      <ScenarioWorkbench />
    </Page>
  )
}
