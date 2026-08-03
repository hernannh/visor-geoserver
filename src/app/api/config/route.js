import { NextResponse } from "next/server";
import { load, redact } from "@/app/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(redact(load()));
}
