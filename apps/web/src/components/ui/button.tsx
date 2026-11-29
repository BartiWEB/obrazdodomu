import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium tracking-label transition-colors duration-200 ease-gallery disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        primary: 'bg-fg text-ground hover:bg-fg-soft',
        outline: 'border border-fg bg-transparent text-fg hover:bg-fg hover:text-ground',
        ghost: 'text-fg underline-offset-4 hover:underline',
        brass: 'bg-brass text-ground hover:bg-brass-strong',
        // na ciemnym tle (hero, CTA): obrys w kolorze karmelu
        light: 'border border-caramel/80 bg-transparent text-ground hover:bg-caramel hover:text-espresso',
      },
      shape: {
        square: '',
        pill: 'rounded-full',
        soft: 'rounded-md',
      },
      size: {
        sm: 'h-9 px-4',
        md: 'h-12 px-6',
        lg: 'h-14 px-8 text-base',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md', shape: 'square' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, shape, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size, shape }), className)} {...props} />;
});
Button.displayName = 'Button';
