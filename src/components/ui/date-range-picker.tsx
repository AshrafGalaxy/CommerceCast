"use client"

import * as React from "react"
import { CalendarIcon, ChevronDown } from "lucide-react"
import { format } from "date-fns"
import { DateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"

export interface DateRangePreset {
    label: string
    range: DateRange
}

interface DateRangePickerProps {
    className?: string
    buttonClassName?: string
    date: DateRange | undefined
    setDate: (date: DateRange | undefined) => void
    presets?: DateRangePreset[]
    minDate?: Date
    maxDate?: Date
    placeholder?: string
    align?: "start" | "center" | "end"
}

export function DateRangePicker({
    className,
    buttonClassName,
    date,
    setDate,
    presets,
    minDate,
    maxDate,
    placeholder = "Pick a date range",
    align = "start",
}: DateRangePickerProps) {
    const [open, setOpen] = React.useState(false)

    const disabledMatchers = React.useMemo(() => {
        const matchers: Array<{ before: Date } | { after: Date }> = []
        if (minDate) matchers.push({ before: minDate })
        if (maxDate) matchers.push({ after: maxDate })
        return matchers.length > 0 ? matchers : undefined
    }, [minDate, maxDate])

    return (
        <div className={cn("inline-flex max-w-full", className)}>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id="date"
                        type="button"
                        variant={"outline"}
                        className={cn(
                            "w-full sm:w-auto sm:min-w-[250px] justify-between gap-2 text-left font-normal rounded-md tabular-nums",
                            !date && "text-muted-foreground",
                            buttonClassName
                        )}
                    >
                        <span className="inline-flex items-center gap-2 truncate">
                            <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span className="truncate">
                                {date?.from ? (
                                    date.to ? (
                                        <>
                                            {format(date.from, "LLL dd, y")} -{" "}
                                            {format(date.to, "LLL dd, y")}
                                        </>
                                    ) : (
                                        format(date.from, "LLL dd, y")
                                    )
                                ) : (
                                    placeholder
                                )}
                            </span>
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-70" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-lg" align={align}>
                    <div className="flex flex-col sm:flex-row">
                        {presets && presets.length > 0 && (
                            <div className="flex flex-row sm:flex-col gap-1 border-b sm:border-b-0 sm:border-r border-border/70 p-2.5 sm:w-40 overflow-x-auto">
                                <p className="hidden sm:block px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Quick Select
                                </p>
                                {presets.map((preset) => (
                                    <Button
                                        key={preset.label}
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="justify-start text-xs h-7 px-2 rounded-md shrink-0"
                                        onClick={() => {
                                            setDate(preset.range)
                                            setOpen(false)
                                        }}
                                    >
                                        {preset.label}
                                    </Button>
                                ))}
                            </div>
                        )}
                        <Calendar
                            autoFocus
                            mode="range"
                            defaultMonth={date?.from ?? minDate}
                            selected={date}
                            onSelect={setDate}
                            numberOfMonths={2}
                            disabled={disabledMatchers}
                        />
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    )
}
