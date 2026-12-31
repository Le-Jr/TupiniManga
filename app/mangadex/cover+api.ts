import { relayList } from "../../src/server/mangadex";

export const GET = (request: Request) => relayList(request, "cover");
