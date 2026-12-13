import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

describe('Auth, RBAC, and Workspace Isolation', () => {
  const app = createApp();

  beforeAll(async () => {
    await startMemoryMongo();
  });

  beforeEach(async () => {
    await clearMemoryMongo();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  async function registerAdmin(overrides = {}) {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/register').send({
      name: 'Alice Admin',
      email: 'alice@acme.io',
      password: 'Password123!',
      workspaceName: 'Acme Cloud',
      currency: 'USD',
      ...overrides
    });
    return { agent, res };
  }

  it('registers first user as admin with new workspace and HTTP-only cl_token cookie', async () => {
    const { agent, res } = await registerAdmin();

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.workspace.currency).toBe('USD');

    const cookies = res.headers['set-cookie'] || [];
    expect(cookies.some((c) => c.startsWith('cl_token=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('alice@acme.io');
    expect(meRes.body.workspace.name).toBe('Acme Cloud');
  });

  it('uses identical error message for wrong email and wrong password on login', async () => {
    await registerAdmin();

    const wrongEmailRes = await request(app).post('/api/auth/login').send({
      email: 'nobody@acme.io',
      password: 'Password123!'
    });

    const wrongPasswordRes = await request(app).post('/api/auth/login').send({
      email: 'alice@acme.io',
      password: 'WrongPassword!'
    });

    expect(wrongEmailRes.status).toBe(401);
    expect(wrongPasswordRes.status).toBe(401);
    expect(wrongEmailRes.body.error.message).toBe(wrongPasswordRes.body.error.message);
  });

  it('enforces role permissions and rejects unknown fields', async () => {
    const { agent: adminAgent } = await registerAdmin();

    const addAnalyst = await adminAgent.post('/api/workspace/members').send({
      name: 'Bob Analyst',
      email: 'bob@acme.io',
      password: 'Password123!',
      role: 'analyst'
    });
    expect(addAnalyst.status).toBe(201);

    const addViewer = await adminAgent.post('/api/workspace/members').send({
      name: 'Vera Viewer',
      email: 'vera@acme.io',
      password: 'Password123!',
      role: 'viewer'
    });
    expect(addViewer.status).toBe(201);

    const analystAgent = request.agent(app);
    await analystAgent.post('/api/auth/login').send({
      email: 'bob@acme.io',
      password: 'Password123!'
    });

    // Analyst cannot manage members
    const analystMembers = await analystAgent.get('/api/workspace/members');
    expect(analystMembers.status).toBe(403);

    // Analyst can update workspace name & requiredTagKeys, but cannot change currency
    const currencyAttempt = await analystAgent.patch('/api/workspace').send({
      currency: 'EUR'
    });
    expect(currencyAttempt.status).toBe(400);

    const workspaceUpdate = await analystAgent.patch('/api/workspace').send({
      name: 'Acme FinOps',
      requiredTagKeys: ['team', 'env']
    });
    expect(workspaceUpdate.status).toBe(200);
    expect(workspaceUpdate.body.workspace.name).toBe('Acme FinOps');
    expect(workspaceUpdate.body.workspace.currency).toBe('USD');

    // Viewer is read-only
    const viewerAgent = request.agent(app);
    await viewerAgent.post('/api/auth/login').send({
      email: 'vera@acme.io',
      password: 'Password123!'
    });
    const viewerPatch = await viewerAgent.patch('/api/workspace').send({ name: 'Hacked' });
    expect(viewerPatch.status).toBe(403);
  });

  it('isolates workspaces and returns 404 for cross-tenant member access', async () => {
    const { agent: admin1 } = await registerAdmin({
      email: 'admin1@one.io',
      workspaceName: 'Workspace One'
    });
    const { agent: admin2 } = await registerAdmin({
      email: 'admin2@two.io',
      workspaceName: 'Workspace Two'
    });

    const member1 = await admin1.post('/api/workspace/members').send({
      name: 'Member One',
      email: 'm1@one.io',
      password: 'Password123!',
      role: 'viewer'
    });
    const member1Id = member1.body.member.id;

    const crossPatch = await admin2
      .patch(`/api/workspace/members/${member1Id}`)
      .send({ role: 'analyst' });
    expect(crossPatch.status).toBe(404);

    const crossDelete = await admin2.delete(`/api/workspace/members/${member1Id}`);
    expect(crossDelete.status).toBe(404);

    // Invalid ObjectId also maps to 404
    const badIdRes = await admin1.delete('/api/workspace/members/not-an-object-id');
    expect(badIdRes.status).toBe(404);
  });

  it('clears cookie on logout and supports profile updates', async () => {
    const { agent } = await registerAdmin();

    const patchRes = await agent.patch('/api/auth/me').send({ name: 'Alice Updated' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.name).toBe('Alice Updated');

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });
});
