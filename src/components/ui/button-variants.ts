import { cva } from "class-variance-authority"

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-300 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[#b81104] focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        default:
          "bg-[#000000] text-[#b81104] hover:bg-[#000000]/90 dark:bg-[#b81104] dark:text-[#000000] dark:hover:bg-[#960e03] dark:hover:shadow-glow active:scale-95 shadow-sm",
        destructive:
          "bg-red-500 text-white hover:bg-red-600 focus-visible:ring-red-500",
        outline:
          "border-2 border-[#000000] dark:border-[#b81104] bg-transparent text-[#000000] dark:text-[#b81104] hover:bg-[#000000] hover:text-[#b81104] dark:hover:bg-[#b81104] dark:hover:text-black",
        secondary:
          "bg-[#b81104] text-[#000000] hover:bg-[#960e03] dark:bg-white/10 dark:text-white dark:hover:bg-white/20 border border-black/10 dark:border-white/20",
        ghost:
          "hover:bg-black/5 dark:hover:bg-white/5 text-[#000000] dark:text-white hover:text-[#b81104]",
        link: "text-[#000000] dark:text-[#b81104] underline-offset-4 hover:underline hover:text-[#b81104] dark:hover:text-[#960e03]",
        lime: "bg-[#b81104] text-[#fffacd] font-semibold hover:bg-[#960e03] hover:shadow-glow active:scale-95",
      },
      size: {
        default: "min-h-10 px-[1.5em] py-[0.55em]",
        sm: "min-h-8 rounded-md px-[1.15em] py-[0.45em] text-xs",
        lg: "min-h-12 rounded-md px-[1.75em] py-[0.65em] text-base",
        xl: "min-h-14 rounded-lg px-[2em] py-[0.75em] text-lg font-semibold",
        icon: "size-10",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
