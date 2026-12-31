import { relayCover } from "../../../../src/server/mangadex";

export const GET = (request: Request, { id, file }: { id: string; file: string }) => relayCover(request, id, file);
