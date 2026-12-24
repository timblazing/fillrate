"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { createContext, type CSSProperties, Fragment, type ReactNode, useContext, useEffect, useState } from "react"

import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"

import { AppSidebar } from "./app-sidebar"

type Crumb = { label: string; href?: string }

const NameContext = createContext<(name: { pathname: string; label: string } | null) => void>(() => {})

/** Names the run or sweep a page shows in the breadcrumb, which otherwise only knows its ID. Renders nothing. */
export function CrumbName({ children }: { children: string }) {
  const setName = useContext(NameContext)
  const pathname = usePathname()
  useEffect(() => {
    setName({ pathname, label: children })
    return () => setName(null)
  }, [setName, pathname, children])
  return null
}

/** Breadcrumb trail for the current route; the sidebar carries the brand, so the header only locates the page. */
export function crumbsFor(pathname: string, name?: string): Crumb[] {
  const [section, id, sub] = pathname.split("/").filter(Boolean)
  switch (section) {
    case "scenarios":
      return [{ label: "Scenarios" }]
    case "runs":
      if (!id) return [{ label: "Runs" }]
      return [
        { label: "Runs", href: "/runs" },
        ...(sub === "sheet" ? [{ label: name ?? "Run", href: `/runs/${id}` }, { label: "Shipment sheets" }] : [{ label: name ?? "Run" }]),
      ]
    case "explore":
      return [{ label: "Runs", href: "/runs" }, { label: "Area counts" }]
    case "experiments":
      return id ? [{ label: "Comparisons", href: "/experiments" }, { label: name ?? "Comparison" }] : [{ label: "Comparisons" }]
    default:
      return []
  }
}

/**
 * Application frame for the product (shadcn sidebar-07 layout): a standard sidebar that collapses to icons, plus a
 * sticky breadcrumb header. Pages render inside it with `Page` from `./page`, which owns width, gutters and spacing.
 * The content column is a div, not SidebarInset's <main>, because each page supplies its own <main>.
 */
export function AppShell({ defaultOpen = true, children }: { defaultOpen?: boolean; children: ReactNode }) {
  const pathname = usePathname()
  const [name, setName] = useState<{ pathname: string; label: string } | null>(null)
  const crumbs = crumbsFor(pathname, name?.pathname === pathname ? name.label : undefined)
  return (
    <SidebarProvider defaultOpen={defaultOpen} style={{ "--sidebar-width": "14rem" } as CSSProperties} className="print:block print:min-h-0 print:bg-transparent print:[&>[data-slot=sidebar]]:hidden">
      <AppSidebar />
      <div
        data-slot="sidebar-inset"
        className="bg-background relative flex w-full min-w-0 flex-1 flex-col"
      >
        <header className="bg-background/80 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur-md print:hidden">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              {crumbs.map((crumb, i) => (
                <Fragment key={i}>
                  {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                  <BreadcrumbItem className={i < crumbs.length - 1 ? "hidden min-w-0 md:inline-flex" : "min-w-0"}>
                    {crumb.href ? (
                      <BreadcrumbLink className="truncate" render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <NameContext value={setName}>{children}</NameContext>
      </div>
    </SidebarProvider>
  )
}
