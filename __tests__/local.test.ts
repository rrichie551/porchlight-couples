import { LocalApi } from '../src/api/local';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('on-device stand-in partner (preview and CI builds)', () => {
  it('joins once from a shared code and answers after you do', async () => {
    let saved = 0;
    const api = new LocalApi({ partner: { name: 'Sam', joinAfterMs: 5, answerAfterMs: 5 }, persist: () => { saved++; } });
    const s = await api.signup('Ana', 'UTC');
    api.setToken(s.token);
    const code = await api.invite();
    await api.invite(); // asking again must not send a second partner
    await sleep(40);
    const st = await api.state();
    expect(st.partner?.name).toBe('Sam');
    expect(api.store.users.size).toBe(2);
    const t = await api.answer(st.today.key, 'hello');
    expect(t.revealed).toBe(false);
    await sleep(40);
    const after = await api.thread(st.today.key);
    expect(after.revealed).toBe(true);
    expect(after.partner?.text).toBeTruthy();
    expect(saved).toBeGreaterThan(0);
    expect(code).toMatch(/^[A-Z]{6}$/);
    api.dispose();
  });
});
