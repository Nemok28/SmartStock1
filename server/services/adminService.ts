import { getRepository } from '../config/database.ts';
import { ERROR_CODES } from '../constants/domain.ts';
import { AppError } from '../middlewares/errorHandler.ts';
import type { StoredUser } from '../repositories/types.ts';
import { nowLabel } from '../utils/time.ts';

export const adminService = {
  async decideBusiness(
    user: StoredUser,
    businessId: string,
    input: {
      decision: 'approved' | 'rejected' | 'info_requested' | 'suspended';
      reason: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const biz = db.businesses.find((b) => b.id === businessId);
      if (!biz) {
        throw new AppError(404, 'Business not found', ERROR_CODES.NOT_FOUND);
      }

      biz.status = input.decision;
      biz.statusReason = input.reason.trim();
      if (input.decision === 'approved') {
        biz.availabilityHighlight = 'Verified Open';
      }

      const actionVerb =
        input.decision === 'approved'
          ? 'approved business'
          : input.decision === 'rejected'
            ? 'rejected business'
            : input.decision === 'suspended'
              ? 'suspended business'
              : 'requested information from';

      db.auditEvents.unshift({
        id: `aud_${Date.now()}`,
        actor: `Admin (${user.name})`,
        actorRole: 'admin',
        action: actionVerb,
        targetType: 'business',
        targetId: biz.id,
        targetName: biz.name,
        reason: input.reason.trim(),
        timestamp: nowLabel(),
      });

      db.notifications.unshift({
        id: `not_${Date.now()}`,
        recipientId: biz.ownerUserId,
        role: 'business_owner',
        title: `Business status: ${input.decision.replace('_', ' ')}`,
        message: `${biz.name} updated by platform review — ${input.reason.trim()}`,
        timestamp: nowLabel(),
        read: false,
      });

      return biz;
    });
  },

  async resolveSupportCase(
    user: StoredUser,
    caseId: string,
    input: {
      refundAmount: number;
      reason: string;
    }
  ) {
    const repo = await getRepository();
    return repo.withTransaction((db) => {
      const sc = db.supportCases.find((c) => c.id === caseId);
      if (!sc) {
        throw new AppError(404, 'Support case not found', ERROR_CODES.NOT_FOUND);
      }

      sc.status = 'Resolved';
      sc.resolutionNote = input.reason.trim();

      const order = db.orders.find((o) => o.id === sc.orderId);
      const amt = Math.max(0, Number(input.refundAmount) || 0);
      if (order && amt > 0) {
        if (amt > order.totalAmount) {
          throw new AppError(
            400,
            'Refund cannot exceed original order total.',
            ERROR_CODES.VALIDATION_ERROR
          );
        }
        order.refundAmount = amt;
        order.paymentStatus = amt >= order.totalAmount ? 'refunded' : 'partially_refunded';
        order.paymentMethodLabel =
          order.paymentStatus === 'refunded'
            ? `Refunded ($${amt.toFixed(2)})`
            : `Partially Refunded ($${amt.toFixed(2)})`;
        order.history.push({
          status: order.paymentStatus,
          actor: `Admin (${user.name})`,
          timestamp: nowLabel(),
          note: input.reason.trim(),
        });
      }

      db.auditEvents.unshift({
        id: `aud_${Date.now()}`,
        actor: `Finance Admin (${user.name})`,
        actorRole: 'admin',
        action: amt > 0 ? `issued $${amt.toFixed(2)} refund on` : 'resolved support case',
        targetType: amt > 0 ? 'payment' : 'case',
        targetId: amt > 0 ? sc.orderId : sc.id,
        targetName: amt > 0 ? `#${sc.orderId}` : `#${sc.id}`,
        reason: input.reason.trim(),
        timestamp: nowLabel(),
      });

      db.notifications.unshift({
        id: `not_${Date.now()}`,
        recipientId: sc.customerId,
        role: 'customer',
        title: `Case #${sc.id} resolved`,
        message:
          amt > 0
            ? `A refund of $${amt.toFixed(2)} was approved for #${sc.orderId}.`
            : `Support case #${sc.id} has been resolved: ${input.reason.trim()}`,
        orderId: sc.orderId,
        timestamp: nowLabel(),
        read: false,
      });

      return { supportCase: sc, order };
    });
  },
};
