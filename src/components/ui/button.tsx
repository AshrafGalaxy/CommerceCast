import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-blue-600 text-white border border-blue-700/70 shadow-sm hover:bg-blue-700 active:bg-blue-800",
        destructive:
          "bg-red-600 text-white border border-red-700/70 shadow-sm hover:bg-red-700 active:bg-red-800",
        outline:
          "border border-border bg-background text-foreground shadow-sm hover:bg-muted/70 hover:border-border/90 active:bg-muted",
        secondary:
          "bg-secondary text-secondary-foreground border border-border/50 shadow-sm hover:bg-secondary/80 active:bg-secondary/70",
        ghost:
          "hover:bg-foreground/5 hover:text-foreground dark:hover:bg-foreground/10 active:bg-foreground/10",
        link: "text-primary underline-offset-4 hover:underline hover:text-blue-600",
      },
      size: {
        default: "h-8 px-3.5 py-1.5 text-[13px]",
        sm: "h-7 rounded text-xs px-2.5",
        lg: "h-9 rounded-md px-5 text-[13.5px]",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
