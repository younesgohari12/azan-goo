// مدیران ربات: وضعیت اتصال و چهار دسترسی ساده

import { api } from '../api.js';
import { el, icon, fmtInt, toFa } from '../ui/dom.js';
import { button, card, pageHeader, emptyState, toneBadge, toast, confirmDialog } from '../ui/components.js';
import { renderFailure, skeletonPage, inlineError } from './shared.js';
import { GRANTS } from '../events.js';
import { navigate } from '../router.js';

export async function render(container, ctx) {
  container.replaceChildren(skeletonPage());

  let staff = [];
  let setup = null;
  try {
    const [staffRes, setupRes] = await Promise.all([api.getStaff(), api.getSetup()]);
    staff = staffRes?.staff || [];
    setup = setupRes;
  } catch (err) {
    container.replaceChildren(renderFailure(err, () => render(container, ctx)));
    return;
  }

  const hasBot = Boolean(setup?.settings?.bot?.username || setup?.bot?.username);
  const st = { busyId: null, error: null, errorFor: null };

  const view = el('div', { class: 'wom-stack' });
  container.replaceChildren(view);
  paint();

  function paint() {
    const connectedCount = staff.filter((member) => member.connected).length;

    view.replaceChildren(
      pageHeader({
        title: 'مدیران ربات',
        lead: 'مدیرانی که از طریق بله سفارش‌ها را می‌بینند و اعلان می‌گیرند. دسترسی هر مدیر را جداگانه تعیین کنید.',
        actions: [
          button({
            label: 'اتصال مدیر جدید',
            variant: 'primary',
            iconName: 'plus',
            onClick: () => navigate(hasBot ? 'onboarding?step=3' : 'onboarding'),
          }),
        ],
      }),

      el(
        'div',
        { class: 'wom-grid-3' },
        el(
          'div',
          { class: 'wom-card wom-stat' },
          el('span', { class: 'wom-stat__label' }, icon('users', 14), el('span', { text: 'مدیران متصل' })),
          el('div', { class: 'wom-stat__value' }, el('span', { text: fmtInt(connectedCount) })),
          el('span', { class: 'wom-stat__sub', text: `از ${fmtInt(staff.length)} مدیر ثبت‌شده` }),
        ),
        el(
          'div',
          { class: 'wom-card wom-stat' },
          el('span', { class: 'wom-stat__label' }, icon('shield', 14), el('span', { text: 'وضعیت اتصال شما' })),
          el(
            'div',
            { class: 'wom-stat__value wom-stat__value--text' },
            toneBadge(setup?.self_connected ? 'ok' : 'neutral', setup?.self_connected ? 'متصل' : 'متصل نیست', setup?.self_connected ? 'check-circle' : 'x-circle'),
          ),
          el('span', { class: 'wom-stat__sub', text: 'اتصال مدیر جاری برای ارسال پیام آزمایشی لازم است.' }),
        ),
        el(
          'div',
          { class: 'wom-card wom-stat' },
          el('span', { class: 'wom-stat__label' }, icon('bell', 14), el('span', { text: 'دسترسی‌های قابل واگذاری' })),
          el('div', { class: 'wom-stat__value' }, el('span', { text: fmtInt(GRANTS.length) })),
          el('span', { class: 'wom-stat__sub', text: 'مشاهده، تغییر وضعیت، اعلان سفارش و هشدار موجودی' }),
        ),
      ),

      card({
        title: 'فهرست مدیران',
        desc: 'تغییر دسترسی بلافاصله ذخیره می‌شود. قطع اتصال نیاز به تأیید دارد.',
        body: staffBody(),
      }),

      el(
        'p',
        { class: 'wom-preview-note' },
        icon('info', 13),
        el('span', {
          text: 'تغییر وضعیت سفارش از بله، علاوه بر این دسترسی‌ها، به قابلیت ووکامرس کاربر و وضعیت‌های مجاز سفارش هم وابسته است.',
        }),
      ),
    );
  }

  function staffBody() {
    if (!staff.length) {
      return emptyState({
        iconName: 'users',
        title: 'هنوز مدیری ثبت نشده است',
        text: 'با اتصال مدیر، اعلان سفارش‌ها به بله همان کاربر می‌رسد.',
        action: button({
          label: 'اتصال مدیر',
          variant: 'primary',
          iconName: 'plus',
          onClick: () => navigate(hasBot ? 'onboarding?step=3' : 'onboarding'),
        }),
      });
    }

    return el(
      'ul',
      { class: 'wom-staff' },
      staff.map((member) => {
        const busy = st.busyId === member.user_id;
        const name = member.name || `کاربر شماره ${toFa(member.user_id)}`;
        return el(
          'li',
          { class: 'wom-staff__item' },
          el(
            'div',
            { class: 'wom-staff__head' },
            el('span', { class: 'wom-avatar', text: String(name).trim().charAt(0) || 'م' }),
            el(
              'div',
              {},
              el('div', { class: 'wom-staff__name', text: name }),
              el(
                'div',
                { class: 'wom-staff__id' },
                'شناسه کاربر: ',
                el('span', { class: 'wom-num', text: toFa(member.user_id) }),
              ),
            ),
            el('span', { class: 'wom-spacer' }),
            busy ? el('span', { class: 'wom-spinner', attrs: { style: 'color:var(--wom-accent)' } }) : null,
            toneBadge(
              member.connected ? 'ok' : 'neutral',
              member.connected ? 'متصل' : 'قطع',
              member.connected ? 'check-circle' : 'x-circle',
            ),
            member.connected
              ? button({
                  label: 'قطع اتصال',
                  variant: 'danger',
                  size: 'sm',
                  onClick: () => disconnect(member),
                })
              : null,
          ),

          el(
            'div',
            { class: 'wom-grants' },
            GRANTS.map((grant) =>
              el(
                'label',
                { class: 'wom-grant' },
                el('input', {
                  attrs: { type: 'checkbox', ...(busy ? { disabled: true } : {}) },
                  props: { checked: (member.grants || []).includes(grant.id) },
                  on: {
                    change: (event) => updateGrants(member, grant.id, event.target.checked),
                  },
                }),
                el('span', {}, el('span', { text: grant.label }), el('span', { class: 'wom-sr', text: grant.hint })),
              ),
            ),
          ),

          st.errorFor === member.user_id && st.error
            ? inlineError(st.error, { onRetry: () => paint(), retryLabel: 'به‌روزرسانی فهرست' })
            : null,
        );
      }),
    );
  }

  async function updateGrants(member, grantId, checked) {
    if (st.busyId) return;
    const previous = [...(member.grants || [])];
    const next = checked ? [...new Set([...previous, grantId])] : previous.filter((id) => id !== grantId);
    member.grants = next;
    st.busyId = member.user_id;
    st.error = null;
    st.errorFor = null;
    paint();
    try {
      const result = await api.setStaffGrants(member.user_id, next);
      member.grants = result?.grants || next;
      toast('دسترسی‌ها ذخیره شد', 'ok');
    } catch (err) {
      member.grants = previous;
      st.error = err;
      st.errorFor = member.user_id;
    } finally {
      st.busyId = null;
      paint();
    }
  }

  async function disconnect(member) {
    if (st.busyId) return;
    const ok = await confirmDialog({
      title: 'قطع اتصال مدیر',
      text: `اتصال ${member.name || `کاربر شماره ${toFa(member.user_id)}`} به بله قطع شود؟ اعلان‌ها و دستورهای این مدیر متوقف می‌شود و برای اتصال دوباره به کد جدید نیاز است.`,
      confirmLabel: 'بله، قطع کن',
      cancelLabel: 'انصراف',
      tone: 'danger',
    });
    if (!ok) return;

    st.busyId = member.user_id;
    st.error = null;
    st.errorFor = null;
    paint();
    try {
      await api.disconnectStaff(member.user_id);
      member.connected = false;
      toast('اتصال مدیر قطع شد', 'ok');
    } catch (err) {
      st.error = err;
      st.errorFor = member.user_id;
    } finally {
      st.busyId = null;
      paint();
    }
  }
}
