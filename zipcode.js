'use strict';

{
  const ZIPCLOUD_API_URL = 'https://zipcloud.ibsnet.co.jp/api/search';
  const REQUEST_TIMEOUT_MS = 10000;

  const errorEl = document.querySelector('#error');
  const searchBtn = document.querySelector('#search');
  const inputEl = document.querySelector('#zipcode');
  const resetBtn = document.querySelector('#reset');
  const addrBodyEl = document.querySelector('#addr');
  const nowZipEls = document.querySelectorAll('.nowzip');

  let isSearching = false;

  function setSearchingState(searching)
  {
    isSearching = searching;
    if (searchBtn)
    {
      searchBtn.disabled = searching;
    }
  }

  if (resetBtn && inputEl)
  {
    resetBtn.addEventListener('click', () => {
      if (isSearching)
      {
        return;
      }
      inputEl.value = '';
      clearMessages();
      inputEl.focus();
    });
  }

  if (searchBtn)
  {
    searchBtn.addEventListener('click', () => {
      execSearch();
    });
  }

  if (inputEl)
  {
    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing)
      {
        e.preventDefault();
        execSearch();
      }
    });
  }

  function clearMessages()
  {
    if (errorEl)
    {
      errorEl.textContent = '';
    }
    editContents(nowZipEls, '');
    if (addrBodyEl)
    {
      addrBodyEl.replaceChildren();
    }
  }

  async function execSearch()
  {
    if (isSearching || !inputEl)
    {
      return;
    }

    const sanitizedZip = sanitizeZipcode(inputEl.value);
    clearMessages();

    if (!isValidZipcode(sanitizedZip))
    {
      if (errorEl)
      {
        errorEl.textContent = `郵便番号が不正です（7桁の数字、または3桁-4桁で入力してください）: ${inputEl.value}`;
      }
      inputEl.focus();
      return;
    }

    setSearchingState(true);

    try
    {
      const endpoint = `${ZIPCLOUD_API_URL}?zipcode=${encodeURIComponent(sanitizedZip)}`;
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok)
      {
        throw new Error(`HTTPステータスエラー: ${response.status}`);
      }

      const zipData = await response.json();

      if (zipData.status === 200)
      {
        editContents(nowZipEls, `郵便番号 : ${sanitizedZip}`);

        if (!Array.isArray(zipData.results) || zipData.results.length === 0)
        {
          if (errorEl)
          {
            errorEl.textContent = '郵便番号から住所が見つかりませんでした。';
          }
          return;
        }

        renderAddresses(addrBodyEl, zipData.results);
      }
      else
      {
        if (errorEl)
        {
          errorEl.textContent = zipData.message || 'API呼び出しエラーが起きました。';
        }
      }
    }
    catch (ex)
    {
      if (ex && ex.name === 'TimeoutError')
      {
        console.error('通信がタイムアウトしました。');
        if (errorEl)
        {
          errorEl.textContent = '通信がタイムアウトしました。時間を置いて再度お試しください。';
        }
        return;
      }

      console.error(ex);
      if (errorEl)
      {
        errorEl.textContent = '通信またはデータ処理中にエラーが発生しました。';
      }
    }
    finally
    {
      setSearchingState(false);
    }
  }

  function editContents(elements, text)
  {
    elements.forEach((el) => {
      el.textContent = text;
    });
  }

  function renderAddresses(container, addresses)
  {
    if (!container)
    {
      return;
    }

    const fragment = document.createDocumentFragment();

    addresses.forEach((address) => {
      const tr = document.createElement('tr');
      const columns = [
        address.zipcode,
        address.address1,
        address.address2,
        address.address3,
        address.kana1,
        address.kana2,
        address.kana3,
        address.prefcode,
      ];

      columns.forEach((val) => {
        const td = document.createElement('td');
        td.textContent = val ?? '';
        tr.appendChild(td);
      });

      fragment.appendChild(tr);
    });

    container.appendChild(fragment);
  }

  function toHalfWidthAlnum(str)
  {
    return str.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => {
      return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
    });
  }

  function sanitizeZipcode(str)
  {
    const halfWidth = toHalfWidthAlnum(str.trim());
    return halfWidth.replace(/[\s ]/g, '');
  }

  function isValidZipcode(str)
  {
    return /^[0-9]{3}-?[0-9]{4}$/.test(str);
  }
}
