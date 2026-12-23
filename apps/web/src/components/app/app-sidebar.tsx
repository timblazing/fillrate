"use client"

import { FlaskConical, LayoutGrid, Route, Truck, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { type ComponentProps } from "react"

import { Sidebar, SidebarContent, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar"

// `also`: pages without their own nav item that belong to this one.
const nav: { href: string; title: string; icon: LucideIcon; also?: string }[] = [
  { href: "/scenarios", title: "Scenarios", icon: LayoutGrid },
  { href: "/runs", title: "Runs", icon: Route, also: "/explore" },
  { href: "/experiments", title: "Experiments", icon: FlaskConical },
]

const under = (pathname: string, href?: string) => !!href && (pathname === href || pathname.startsWith(`${href}/`))

/**
 * Product sidebar: brand and one flat list, collapsing to icons.
 * Only the header's SidebarTrigger (or ⌘B) toggles it; there is deliberately no SidebarRail.
 */
export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()
  // The mobile sidebar is a sheet: close it once a destination is chosen.
  const close = () => isMobile && setOpenMobile(false)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="h-14 justify-center">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Fillrate" className="hover:bg-transparent" render={<Link href="/scenarios" onClick={close} />}>
              <Truck />
              <span className="text-[14px]/5 font-medium tracking-[-0.015em]">Fillrate</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="App" className="contents print:hidden">
          <SidebarGroup className="py-0">
            <SidebarMenu className="gap-0.5">
              {nav.map((item) => {
                const current = under(pathname, item.href) || under(pathname, item.also)
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={current}
                      aria-current={current ? "page" : undefined}
                      className="text-muted-foreground [&>svg]:text-muted-foreground"
                      render={<Link href={item.href} onClick={close} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}
