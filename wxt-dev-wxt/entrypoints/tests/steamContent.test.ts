import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import { parseSteamFreeGames } from '../utils/steamGames';
import { MessageRequest } from '../types/messageRequest';

const SEARCH_PAGE = `
  <div id="global_actions"><a id="account_pulldown">me</a></div>
  <div id="search_result_container">
    <a class="search_result_row" data-ds-tagids="[597]"
       href="https://store.steampowered.com/app/220/Tom__Jerry/?snr=1_7_7_2300_150_1">
      <img src="https://cdn.example/220.jpg"><span class="title">Tom &amp; Jerry</span>
    </a>
  </div>`;

describe("Steam's search tab, opened when the background can't read the page itself", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    document.body.innerHTML = SEARCH_PAGE;
  });

  // The list, "New" tags, notices and Claimed all key on these, so a fallback check must not
  // turn a known game into another one.
  it('reports each game with the title and link a background check stores', async () => {
    vi.stubGlobal('defineContentScript', (definition: unknown) => definition);
    const { default: steam } = await import('../steam.content');
    const sent: MessageRequest[] = [];
    vi.spyOn(fakeBrowser.runtime, 'sendMessage').mockImplementation((async (message: MessageRequest) => { sent.push(message); }) as never);
    steam.main({} as never);

    await fakeBrowser.runtime.onMessage.trigger({ target: 'content', action: 'getFreeGames' });
    await vi.waitFor(() => expect(sent.map((message) => message.action)).toContain('closeTab'));

    const listing = sent.find((message) => message.action === 'claimFreeGames');
    expect(listing?.data.freeGames).toEqual(parseSteamFreeGames(SEARCH_PAGE));
    expect(listing?.data.freeGames[0]).toMatchObject({ title: 'Tom & Jerry', link: 'https://store.steampowered.com/app/220/Tom__Jerry/' });
  });
});
