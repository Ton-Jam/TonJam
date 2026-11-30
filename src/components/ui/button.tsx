import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import { colors, radius, typography, spacing } from "@/design"

// Consume design system tokens explicitly for custom style attributes if needed
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        primary: "text-white border border-[#00D4FF]/50 shadow-[0_0_18px_rgba(0,136,255,0.34)] hover:shadow-[0_0_24px_rgba(0,180,255,0.5)]",
        secondary: "bg-[#171B26]/75 backdrop-blur-md border border-[#00A3FF]/25 hover:border-[#00D4FF]/55 hover:bg-[#1E2433]/85 text-white",
        ghost: "bg-transparent hover:bg-white/[0.06] text-white",
        outline: "bg-[#121620]/60 backdrop-blur-md border border-[#00A3FF]/35 hover:border-[#00D4FF]/70 hover:bg-[#00A3FF]/10 text-white",
        destructive: "hover:opacity-90 text-white",
        success: "hover:opacity-90 text-white",
        default: "text-white border border-[#00D4FF]/50 shadow-[0_0_18px_rgba(0,136,255,0.34)] hover:shadow-[0_0_24px_rgba(0,180,255,0.5)]",
        link: "underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-xs",
        lg: "h-13 px-8 text-base",
        icon: "h-11 w-11",
        "icon-sm": "size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  style,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  // Explicitly map component style properties to dark glassmorphism & electric blue neon tokens
  const getVariantStyles = (v: string): React.CSSProperties => {
    switch (v) {
      case "primary":
      case "default":
        return {
          background: 'linear-gradient(135deg, #0099FF 0%, #0057FF 58%, #00C8FF 100%)',
          color: '#FFFFFF',
          borderColor: 'rgba(0, 212, 255, 0.5)',
        };
      case "secondary":
        return {
          background: 'linear-gradient(155deg, rgba(28, 33, 46, 0.78) 0%, rgba(16, 20, 29, 0.7) 100%)',
          color: colors.dark.textPrimary,
          borderColor: 'rgba(0, 163, 255, 0.25)',
        };
      case "ghost":
        return {
          backgroundColor: colors.dark.transparent,
          color: colors.dark.textPrimary,
        };
      case "outline":
        return {
          background: 'rgba(18, 22, 32, 0.6)',
          color: colors.dark.textPrimary,
          borderColor: 'rgba(0, 163, 255, 0.35)',
        };
      case "destructive":
        return {
          backgroundColor: colors.dark.error,
          color: colors.dark.textPrimary,
        };
      case "success":
        return {
          backgroundColor: colors.dark.success,
          color: colors.dark.textPrimary,
        };
      case "link":
        return {
          backgroundColor: colors.dark.transparent,
          color: '#38BDF8',
        };
      default:
        return {};
    }
  };

  // Dynamically apply button radius, typography, colors, and margins from design tokens
  const tokenStyle: React.CSSProperties = {
    borderRadius: radius.button,
    fontFamily: typography.fontFamily.primary,
    fontSize: size === "sm" ? typography.fontSize.caption : typography.fontSize.button,
    fontWeight: typography.fontWeight.semibold,
    letterSpacing: typography.letterSpacing.normal,
    ...getVariantStyles(variant),
    ...style,
  }

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      style={tokenStyle}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

function IconButton({
  className,
  variant = "secondary",
  size = "icon",
  style,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant={variant}
      size={size}
      style={{ borderRadius: radius.full, ...style }}
      className={cn(className)}
      {...props}
    />
  )
}

export { Button, IconButton, buttonVariants }

