
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check
    if (url.pathname === '/health') {
      return Response.json({
        ok: true,
        app: 'ScoreCast Cricket Scoreboard',
        sync: 'enabled'
      });
    }

    // Shared match API
    if (url.pathname === '/api/state') {
      if (!env.MATCH_ROOM) {
        return Response.json(
          { error: 'MATCH_ROOM binding is missing' },
          { status: 500 }
        );
      }

      const id = env.MATCH_ROOM.idFromName('scorecast-main-match');
      const room = env.MATCH_ROOM.get(id);

      if (request.method === 'GET') {
        return room.fetch(
          'https://match-room/state',
          { method: 'GET' }
        );
      }

      if (request.method === 'PUT' || request.method === 'POST') {
        let state;

        try {
          state = await request.json();
        } catch {
          return Response.json(
            { error: 'Invalid JSON' },
            { status: 400 }
          );
        }

        return room.fetch(
          'https://match-room/state',
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(state)
          }
        );
      }

      return Response.json(
        { error: 'Method not allowed' },
        { status: 405 }
      );
    }

    // Website files
    return env.ASSETS.fetch(request);
  }
};

export class MatchRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    if (request.method === 'GET') {
      const state =
        await this.ctx.storage.get('match-state') || null;

      return Response.json(
        { state },
        {
          headers: {
            'Cache-Control': 'no-store'
          }
        }
      );
    }

    if (request.method === 'PUT') {
      let state;

      try {
        state = await request.json();
      } catch {
        return Response.json(
          { error: 'Invalid JSON' },
          { status: 400 }
        );
      }

      if (
        !state ||
        !Array.isArray(state.teams) ||
        typeof state.score !== 'number'
      ) {
        return Response.json(
          { error: 'Invalid match state' },
          { status: 400 }
        );
      }

      await this.ctx.storage.put('match-state', state);

      return Response.json({
        ok: true,
        updated: true
      });
    }

    return Response.json(
      { error: 'Method not allowed' },
      { status: 405 }
    );
  }
}
