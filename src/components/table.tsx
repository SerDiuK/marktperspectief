import { cn } from "cn";

const sizes = {
    default: "text-sm",
    sm: "text-note",
};

export function Table({
    size = "default",
    className,
    ...props
}: React.ComponentProps<"table"> & { size?: keyof typeof sizes }) {
    return (
        <div className="overflow-x-auto">
            <table
                data-size={size}
                className={cn("group/table w-full tabular-nums", sizes[size], className)}
                {...props}
            />
        </div>
    );
}

export function TableHeader({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <thead className={cn("text-left text-xs", className)}>
            <tr className="border-b-2 border-foreground group-data-[size=sm]/table:border-b group-data-[size=sm]/table:border-border">
                {children}
            </tr>
        </thead>
    );
}

export function TableHead({ className, ...props }: React.ComponentProps<"th">) {
    return (
        <th
            className={cn(
                "h-10 font-bold not-first:pl-4 group-data-[size=sm]/table:h-auto group-data-[size=sm]/table:pb-2 group-data-[size=sm]/table:font-semibold group-data-[size=sm]/table:text-muted-foreground group-data-[size=sm]/table:not-first:pl-3",
                className,
            )}
            {...props}
        />
    );
}

const variants = {
    plain: "",
    link: "relative transition-colors hover:bg-accent active:bg-input",
};

export function TableRow({
    variant = "plain",
    className,
    ...props
}: React.ComponentProps<"tr"> & { variant?: keyof typeof variants }) {
    return <tr className={cn("border-b", variants[variant], className)} {...props} />;
}

export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
    return (
        <td
            className={cn(
                "py-3 not-first:pl-4 group-data-[size=sm]/table:py-2.5 group-data-[size=sm]/table:not-first:pl-3",
                className,
            )}
            {...props}
        />
    );
}
