"use client";

import { LogOut, User } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/store/PropertyContext";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type UserAvatarMenuProps = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "PF";
  }

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function UserAvatarMenu({
  name,
  email,
  image,
}: UserAvatarMenuProps) {
  const { logout, state } = useApp();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu" className="rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
        <Avatar className="h-9 w-9">
          <AvatarImage src={image || undefined} alt={name ?? ""} />
          <AvatarFallback className="bg-crimson font-semibold text-white">
            {getInitials(name ?? "")}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="text-sm font-medium truncate">{name ?? "User"}</p>
          <p className="truncate text-xs text-muted-foreground">{email ?? ""}</p>
        </div>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="cursor-pointer">My profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/inquiries" className="cursor-pointer">Sent inquiries</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/dashboard" className="cursor-pointer">
            <User className="mr-2 h-4 w-4" />
            Dashboard
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/saved" className="cursor-pointer">
            Saved Properties
          </Link>
        </DropdownMenuItem>
        {state.canViewAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin" prefetch={false} className="cursor-pointer">Administration</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer text-red-600 focus:text-red-600"
          onSelect={(event) => {
            event.preventDefault();
            void logout();
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
