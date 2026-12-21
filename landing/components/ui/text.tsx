import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface TextProps {
  variant: "heading" | "heading2" | "heading3" | "base" | "sm";
  className?: string;
  children: ReactNode;
}

const Text = ({ variant, className, children }: TextProps) => {

  if(variant === "sm") {
    return (
      <p
        className={cn(
          "text-sm text-gray-900 dark:text-white",
          className,
        )}
      >
        {children}
      </p>
    );
  }


  if (variant === "base") {
    return (
      <p
        className={cn(
          "text-lg tracking-tight text-gray-600 dark:text-gray-400 max-w-2xl mx-auto",
          className,
        )}
      >
        {children}
      </p>
    );
  }

  if (variant === "heading2") {
    return (
      <h2
        className={cn(
          "text-3xl font-medium tracking-tighter text-gray-900 dark:text-white max-w-3xl sm:text-4xl",
          className,
        )}
      >
        {children}
      </h2>
    );
  }

  if (variant === "heading3") {
    return (
      <h3
        className={cn(
          "text-lg font-medium tracking-tight text-gray-900 dark:text-white",
          className,
        )}
      >
        {children}
      </h3>
    );
  }

  return (
    <h1
      className={cn(
        "text-4xl font-medium tracking-tighter text-gray-900 dark:text-white max-w-3xl sm:text-6xl",
        className,
      )}
    >
      {children}
    </h1>
  );
};

export default Text;
