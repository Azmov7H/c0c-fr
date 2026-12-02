import React from "react"

export default function Logo() {
  return (
    <div className="flex items-center gap-3 px-2 group">
      {/* Icon */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/avyra-mark.svg"
        alt=""
        width={36}
        height={36}
        className="h-9 w-9 shrink-0 rounded-lg shadow-sm"
      />

      {/* Text */}
      <div className="flex flex-col leading-none group-data-[collapsible=icon]:hidden">
        <span className="text-sm font-semibold tracking-tight">Avyra</span>
        <span className="text-xs text-muted-foreground">Content Engine</span>
      </div>
    </div>
  )
}
