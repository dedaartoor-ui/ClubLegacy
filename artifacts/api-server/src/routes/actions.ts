import { Router, type IRouter } from "express";
import { PerformClubActionParams, PerformClubActionBody, PerformClubActionResponse } from "@workspace/api-zod";
import { authenticate, assert, transaction, lockClub, member } from "../lib/access";
import { knowledgeAction } from "../lib/knowledge-actions";
import { proposalAction } from "../lib/proposal-actions";
import { adminAction } from "../lib/admin-actions";
import { deleteClub, withdrawJoinRequest } from "../lib/club-lifecycle";

const router: IRouter = Router();
router.post("/clubs/:clubId/actions", authenticate, async (req, res): Promise<void> => {
  const { clubId } = PerformClubActionParams.parse(req.params);
  const input = PerformClubActionBody.parse(req.body);
  const id = await transaction(async c => {
    // Serialize club state changes so approval, leaving, snapshots and votes cannot race.
    await lockClub(c, clubId);
    if (input.action === "cancelJoinRequest") {
      return withdrawJoinRequest(c, clubId, res.locals.userId, input.id);
    }
    const me = await member(c, clubId, res.locals.userId);
    if (input.action === "deleteClub") return deleteClub(c, me, input.name);
    const id = await knowledgeAction(c, me, input)
      ?? await proposalAction(c, me, input)
      ?? await adminAction(c, me, input);
    assert(id, 400, "Unsupported club action.");
    return id;
  });
  res.json(PerformClubActionResponse.parse({ success: true, id }));
});
export default router;
