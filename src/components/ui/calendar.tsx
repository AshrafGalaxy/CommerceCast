"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("relative p-3", className)}
      classNames={{
        months: "relative flex flex-col sm:flex-row gap-6",
        month: "space-y-3",
        month_caption: "flex justify-center h-7 relative items-center",
        caption_label: "text-sm font-semibold tracking-tight",
        nav: "flex items-center",
        button_previous:
          "h-7 w-7 inline-flex items-center justify-center p-0 text-muted-foreground hover:text-foreground transition-colors absolute left-0 top-0 z-10 bg-transparent border-0 shadow-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-md",
        button_next:
          "h-7 w-7 inline-flex items-center justify-center p-0 text-muted-foreground hover:text-foreground transition-colors absolute right-0 top-0 z-10 bg-transparent border-0 shadow-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-md",
        month_grid: "w-full border-collapse",
        weekdays: "flex mb-1",
        weekday:
          "text-muted-foreground w-9 font-medium text-[0.75rem] text-center",
        week: "flex w-full mt-1",
        day: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 p-0 font-normal rounded-md transition-colors hover:bg-muted hover:text-foreground aria-selected:opacity-100 tabular-nums"
        ),
        range_start:
          "bg-primary text-primary-foreground rounded-l-md [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground",
        range_end:
          "bg-primary text-primary-foreground rounded-r-md [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground",
        selected:
          "bg-primary text-primary-foreground rounded-md [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground",
        today: "[&>button]:border [&>button]:border-primary/50 [&>button]:font-semibold",
        outside:
          "text-muted-foreground/60 opacity-75 aria-selected:bg-primary/10 aria-selected:text-muted-foreground",
        disabled: "text-muted-foreground/55 opacity-70 pointer-events-none",
        range_middle:
          "bg-primary/15 text-foreground rounded-none [&>button]:bg-transparent [&>button]:text-foreground [&>button]:hover:bg-primary/25 [&>button]:hover:text-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: chevronClassName }) =>
          orientation === "left" ? (
            <ChevronLeft className={cn("h-4 w-4", chevronClassName)} />
          ) : (
            <ChevronRight className={cn("h-4 w-4", chevronClassName)} />
          ),
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
