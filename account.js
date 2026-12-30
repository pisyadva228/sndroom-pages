(() => {
  'use strict';
  const clientConfig = window.SNDROOM_AUTH;
  const status = document.getElementById('accountStatus');
  const guest = document.getElementById('accountGuest');
  const profile = document.getElementById('accountProfile');
  const title = document.getElementById('accountTitle');
  const lead = document.getElementById('accountLead');
  const forms = {
    login: document.getElementById('loginForm'),
    signup: document.getElementById('signupForm'),
    confirm: document.getElementById('confirmForm'),
    forgot: document.getElementById('forgotForm'),
    recoveryCode: document.getElementById('recoveryCodeForm'),
    reset: document.getElementById('resetForm'),
    profile: document.getElementById('profileForm')
  };

  function showMessage(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  }

  if (!clientConfig?.url || !clientConfig?.key || !window.supabase) {
    showMessage('Подключение аккаунтов пока недоступно. Попробуй позже.', true);
    return;
  }

  const authSite = new URL('account.html', location.href);
  authSite.search = '';
  authSite.hash = '';
  const client = window.sndClient;
  let activeUser = null;
  let recovery = false;
  const invitation = new URLSearchParams(location.hash.slice(1)).get('invite');
  let accepting = false;
  const requestedReturn = new URLSearchParams(location.search);
  const messageReturn = !invitation && requestedReturn.get('next') === 'messages'
    ? new URL('messages.html', authSite) : null;
  if (messageReturn) {
    const to = requestedReturn.get('to');
    const beat = requestedReturn.get('beat');
    if (to && /^[a-z0-9_]{3,24}$/i.test(to)) {
      messageReturn.searchParams.set('to', to);
      if (beat && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(beat))
        messageReturn.searchParams.set('beat', beat);
    }
  }
  let redirectStarted = false;

  function accountPage(mode) {
    const url = new URL(authSite);
    if (mode && mode !== 'login') url.searchParams.set('mode', mode);
    if (messageReturn) {
      url.searchParams.set('next', 'messages');
      for (const [name, value] of messageReturn.searchParams) url.searchParams.set(name, value);
    }
    return url;
  }

  function returnToMessages(session) {
    if (!session?.user || !messageReturn || recovery || accepting) return false;
    if (!redirectStarted) {
      redirectStarted = true;
      location.replace(messageReturn.href);
    }
    return true;
  }

  if (invitation) history.replaceState(null, '', authSite.href);
  if (messageReturn) {
    for (const link of guest.querySelectorAll('a[href]')) {
      const url = new URL(link.href, authSite);
      if (url.origin === authSite.origin && url.pathname === authSite.pathname && !url.hash)
        link.href = accountPage(url.searchParams.get('mode')).href;
    }
  }
  let signedOutMessage = '';
  let initialized = false;
  let revision = 0;
  let busy = false;

  function setupRoles(form) {
    const picker = form.querySelector('.account-roles');
    const boxes = Array.from(picker.querySelectorAll('input[name="roles"]'));
    const toggle = picker.querySelector('.role-toggle');
    const count = picker.querySelector('output');
    const error = picker.querySelector('.role-error');

    function refresh() {
      const selected = boxes.filter(box => box.checked).length;
      count.value = `Выбрано ${selected} из ${boxes.length}`;
      toggle.textContent = selected === boxes.length ? 'Снять все' : 'Выбрать все';
      error.hidden = true;
    }

    picker.addEventListener('change', refresh);
    toggle.addEventListener('click', () => {
      const selectAll = boxes.some(box => !box.checked);
      for (const box of boxes) box.checked = selectAll;
      refresh();
    });
    form.addEventListener('submit', event => {
      if (boxes.some(box => box.checked)) return;
      event.preventDefault();
      error.hidden = false;
      boxes[0].focus();
    });
    refresh();
    return roles => {
      if (form === forms.profile) {
        const owner = activeUser?.id === '60fffab8-cffd-4918-ac6c-5cb4a57664c5';
        const developer = boxes.find(box => box.value === 'developer');
        if (owner && !developer) {
          const label = boxes[0].closest('label').cloneNode(true);
          const input = label.querySelector('input');
          input.value = 'developer';
          label.querySelector('span').textContent = 'Разработчик';
          picker.querySelector('.role-options').append(label);
          boxes.push(input);
        } else if (!owner && developer) {
          developer.closest('label').remove();
          boxes.splice(boxes.indexOf(developer), 1);
        }
      }
      for (const box of boxes) box.checked = roles.includes(box.value);
      refresh();
    };
  }

  const setSignupRoles = setupRoles(forms.signup);
  const setProfileRoles = setupRoles(forms.profile);

  function errorMessage(error) {
    const code = error?.code;
    const message = String(error?.message || '');
    if (code === '23505') return 'Этот username уже занят. Выбери другой.';
    if (code === 'invalid_credentials') return 'Проверь почту и пароль.';
    if (code === 'email_not_confirmed') return 'Подтверди почту по письму, затем войди.';
    if (code === 'weak_password') return 'Выбери более надёжный пароль.';
    if (code === 'email_address_not_authorized' || /not authorized|allowlist|verified recipient/i.test(message))
      return 'Не удалось отправить письмо на этот адрес. Проверь почту и подсказки в разделе поддержки.';
    if (/error sending confirmation email|error sending recovery email/i.test(message))
      return 'Не удалось отправить код. Попробуй немного позже. Подсказки есть в разделе поддержки.';
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error?.status === 429)
      return 'Слишком много попыток. Повтори позже.';
    if (code === 'user_already_exists' || code === 'email_exists')
      return 'Попробуй войти или восстановить пароль.';
    if (code === 'signup_disabled') return 'Регистрация сейчас закрыта. Попробуй позже.';
    if (code === 'otp_expired' || code === 'invalid_otp') return 'Код неверный или устарел. Проверь его или запроси новый.';
    return 'Не удалось выполнить действие. Проверь подключение и повтори.';
  }

  function showGuest() {
    clearPreview();
    try { sessionStorage.removeItem(cacheKey); } catch {}
    activeUser = null;
    guest.hidden = false;
    profile.hidden = true;
    forms.reset.hidden = true;
    const requested = new URLSearchParams(location.search).get('mode');
    const mode = ['signup', 'confirm', 'forgot', 'recoveryCode'].includes(requested) ? requested : 'login';
    title.textContent = mode === 'signup' ? 'Регистрация' : 'Твой аккаунт';
    lead.textContent = mode === 'signup'
      ? 'Можно выбрать сразу несколько ролей.'
      : 'Войди, чтобы настроить профиль и начать работать с площадкой.';
    for (const key of ['login', 'signup', 'confirm', 'forgot', 'recoveryCode']) forms[key].hidden = key !== mode;
    guest.querySelectorAll('[data-mode]').forEach(link => {
      if (link.dataset.mode === mode || (mode === 'confirm' && link.dataset.mode === 'signup')) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function showCodeForm(mode, email, message) {
    history.replaceState(null, '', accountPage(mode).href);
    showGuest();
    forms[mode].elements.email.value = email;
    forms[mode].elements.token.value = '';
    forms[mode].elements.token.focus();
    showMessage(message);
  }

  function setAvatar(url, displayName) {
    const image = document.getElementById('avatarImage');
    const initial = document.getElementById('avatarInitial');
    initial.textContent = (displayName || 'С').trim().slice(0, 1).toUpperCase();
    image.hidden = true;
    initial.hidden = false;
    if (url) {
      image.onload = () => {image.hidden = false; initial.hidden = true;};
      image.onerror = () => {image.hidden = true; initial.hidden = false;};
      image.src = url;
    } else {
      image.onload = null;
      image.removeAttribute('src');
    }
  }

  const cacheKey = 'sndroom-profile-v1';
  const avatar = forms.profile.elements.avatar;
  const edit = document.getElementById('avatarEdit');
  let preview = '';
  let photo = '';
  let savedPreview = '';
  let currentProfile;
  let card;
  const fields=forms.profile.elements;
  const publicLink=document.getElementById('publicLink');
  const networks=Object.entries(community.networks);
  for(const [key,[title,domain]] of networks){
    const label=document.createElement('label');
    const input=document.createElement('input');
    input.type='url';input.name=key;input.maxLength=500;
    input.placeholder='https://'+domain+'/'+(key==='youtube'?'@':'')+'artist';
    input.setAttribute('aria-label',title);
    label.append(community.icon(key),title,input);
    document.getElementById('networks').append(label);
  }
  function showCard(value) {
    card=value;
    fields.handle.value=card?.username||'';
    for(const [key] of networks)fields[key].value='';
    for(const value of card?.links||[]){
      const site=community.social(value);
      if(site)fields[site.key].value=site.href;
    }
    publicLink.hidden=!card;
    if(card) publicLink.href='profile.html?u='+encodeURIComponent(card.username);
    else publicLink.removeAttribute('href');
  }
  let ready = false;

  function clearPreview() {
    if (savedPreview) URL.revokeObjectURL(savedPreview);
    savedPreview = '';
    if (preview) URL.revokeObjectURL(preview);
    preview = '';
    avatar.value = '';
  }

  function validAvatar(file) {
    return file.size > 0 && file.size <= 2 * 1024 * 1024 &&
      ['image/png', 'image/jpeg', 'image/webp'].includes(file.type);
  }

  edit.onclick = () => avatar.click();
  avatar.onchange = () => {
    const file = avatar.files[0];
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    preview = '';
    if (!validAvatar(file)) {
      avatar.value = '';
      setAvatar(photo, currentProfile.display_name);
      showMessage('Выбери JPG, PNG или WebP размером до 2 МБ.', true);
      return;
    }
    preview = URL.createObjectURL(file);
    setAvatar(preview, currentProfile.display_name);
    showMessage('Чтобы применить фото, нажми «Сохранить изменения».');
  };

  function enableProfile(enabled) {
    edit.disabled = !enabled;
    for (const field of forms.profile.elements) field.disabled = !enabled;
  }

  function fillProfile(data) {
    forms.profile.elements.display_name.value = data.display_name;
    forms.profile.elements.bio.value = data.bio;
    setProfileRoles(data.roles);
    if (!photo && !preview) setAvatar(null, data.display_name);
  }

  async function refreshPhoto(data, ticket) {
    if (!data.avatar_path) return;
    try {
      const result = await client.storage.from('profile-avatars').createSignedUrl(data.avatar_path, 600);
      if (ticket !== revision || result.error) return;
      photo = result.data.signedUrl;
      if (!preview) setAvatar(photo, data.display_name);
    } catch { /* The initial stays visible if storage is unavailable. */ }
  }

  function remember(user, data) {
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ id: user.id, data })); } catch {}
  }

  async function loadProfile(user, ticket) {
    clearPreview();
    photo = '';
    ready = false;
    enableProfile(false);
    showCard(null);
    const meta = user.user_metadata || {};
    let initial = {display_name: meta.display_name || '', roles: meta.roles || [], bio: ''};
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey));
      if (cached?.id === user.id && Array.isArray(cached.data.roles)) initial = cached.data;
    } catch {}
    fillProfile(initial);
    profile.hidden = false;
    if (initial.avatar_path) refreshPhoto(initial, ticket);
    const { data, error } = await client.from('profiles')
      .select('display_name, roles, bio, avatar_path').eq('id', user.id).single();
    if (ticket !== revision) return;
    if (error || !data) {
      showMessage('Не получилось обновить профиль. Попробуй обновить страницу.', true);
      return;
    }
    const result=await client.from('author_cards').select('username,links,avatar').eq('id',user.id).maybeSingle();
    if(ticket!==revision)return;
    if(result.error){
      showMessage('Не удалось загрузить настройки публикации. Обнови страницу.',true);
      return;
    }
    showCard(result.data);
    currentProfile = data;
    remember(user, data);
    fillProfile(data);
    if (initial.avatar_path !== data.avatar_path) {
      if (!data.avatar_path) {
        ++revision;
        photo = '';
        setAvatar(null, data.display_name);
      } else refreshPhoto(data, ticket);
    }
    ready = true;
    enableProfile(true);
  }

  async function renderSession(session) {
    if (redirectStarted) return;
    if (session && !recovery && activeUser?.id === session.user.id && !profile.hidden) return;
    const ticket = ++revision;
    initialized = true;
    if (invitation && !accepting && !session) {
      guest.hidden = profile.hidden = forms.reset.hidden = true;
      title.textContent = 'Приглашение в SNDRoom';
      lead.textContent = 'Подтверди приглашение, чтобы задать свой пароль.';
      if (document.getElementById('acceptInvite')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn primary';
      button.id = 'acceptInvite';
      button.textContent = 'Принять приглашение';
      lead.after(button);
      button.onclick = async () => {
        button.disabled = true;
        accepting = recovery = true;
        try {
          const {data,error} = await client.auth.verifyOtp({token_hash:invitation,type:'invite'});
          if (error || !data.session) throw error || Error();
          button.remove();
          await renderSession(data.session);
        } catch {
          recovery = accepting = false;
          button.disabled = false;
          showMessage('Не удалось принять приглашение. Проверь подключение или запроси новую ссылку.',true);
        }
      };
      return;
    }
    if (!session) {
      showGuest();
      showMessage(signedOutMessage);
      signedOutMessage = '';
      recovery = false;
      return;
    }

    if (recovery) {
      activeUser = session.user;
      guest.hidden = true;
      profile.hidden = true;
      title.textContent = accepting ? 'Создай пароль' : 'Восстановление пароля';
      lead.textContent = 'Придумай новый пароль для своего аккаунта.';
      forms.reset.hidden = false;
      showMessage('');
      return;
    }

    if (returnToMessages(session)) return;
    history.replaceState(null, '', authSite.href);
    activeUser = session.user;
    guest.hidden = true;
    forms.reset.hidden = true;
    profile.hidden = true;
    title.textContent = 'Твой профиль';
    lead.textContent = 'Управляй своим именем, аватаром и ролями.';
    document.getElementById('profileEmail').textContent = session.user.email || '';
    showMessage('');
    await loadProfile(session.user, ticket);
  }

  let authEventRevision = 0;
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recovery = true;
    if (event === 'TOKEN_REFRESHED' && initialized) return;
    const eventTicket = ++authEventRevision;
    setTimeout(() => {
      if (eventTicket !== authEventRevision) return;
      renderSession(session).catch(() => showMessage('Не удалось подключиться. Попробуй обновить страницу.', true));
    }, 0);
  });

  function bind(form, handler) {
    form.addEventListener('submit', async event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (busy) return;
      busy = true;
      const button = event.submitter || form.querySelector('button[type="submit"]');
      const originalLabel = button.textContent;
      button.disabled = true;
      if (form === forms.profile) edit.disabled = true;
      button.textContent = 'Подожди…';
      showMessage('');
      try {
        await handler(new FormData(form), button.value);
      } catch (error) {
        showMessage(errorMessage(error), true);
      } finally {
        button.disabled = false;
        if (form === forms.profile) edit.disabled = !ready;
        button.textContent = originalLabel;
        busy = false;
      }
    });
  }

  bind(forms.login, async data => {
    const email = data.get('email').trim();
    const { data: result, error } = await client.auth.signInWithPassword({
      email,
      password: data.get('password')
    });
    if (error?.code === 'email_not_confirmed') {
      showCodeForm('confirm', email, 'Подтверди почту по письму, затем войди.');
      return;
    }
    if (error) throw error;
    forms.login.reset();
    returnToMessages(result?.session);
  });

  bind(forms.signup, async data => {
    const displayName = data.get('display_name').trim();
    if (displayName.length < 2) {
      showMessage('Введи никнейм длиной от 2 символов.', true);
      forms.signup.elements.display_name.focus();
      return;
    }
    const email = data.get('email').trim();
    const { data: result, error } = await client.auth.signUp({
      email,
      password: data.get('password'),
      options: { data: { display_name: displayName, roles: data.getAll('roles') } }
    });
    if (error) throw error;
    forms.signup.reset();
    setSignupRoles([]);
    if (!result.session) showCodeForm('confirm', email, 'Проверь почту и введи код для завершения регистрации.');
    else returnToMessages(result.session);
  });

  bind(forms.forgot, async data => {
    const email = data.get('email').trim();
    const { error } = await client.auth.resetPasswordForEmail(email);
    if (error) throw error;
    forms.forgot.reset();
    showCodeForm('recoveryCode', email, 'Если аккаунт существует, код придёт на почту.');
  });

  bind(forms.confirm, async (data, action) => {
    if (!forms.confirm.elements.email.reportValidity()) return;
    const email = data.get('email').trim();
    if (action === 'resend') {
      const { error } = await client.auth.resend({ type: 'signup', email });
      if (error) throw error;
      showMessage('Проверь почту: мы отправили новый код, если аккаунт ожидает подтверждения.');
      return;
    }
    const { data: result, error } = await client.auth.verifyOtp({ email, token: data.get('token').trim(), type: 'email' });
    if (error) throw error;
    forms.confirm.reset();
    returnToMessages(result?.session);
  });

  bind(forms.recoveryCode, async (data, action) => {
    if (!forms.recoveryCode.elements.email.reportValidity()) return;
    const email = data.get('email').trim();
    if (action === 'resend') {
      const { error } = await client.auth.resetPasswordForEmail(email);
      if (error) throw error;
      showMessage('Если аккаунт существует, новый код придёт на почту.');
      return;
    }
    recovery = true;
    const { error } = await client.auth.verifyOtp({ email, token: data.get('token').trim(), type: 'recovery' });
    if (error) {
      recovery = false;
      throw error;
    }
    forms.recoveryCode.reset();
  });

  bind(forms.reset, async data => {
    if (data.get('password') !== data.get('password_confirm')) {
      showMessage('Пароли не совпадают.', true);
      forms.reset.elements.password_confirm.focus();
      return;
    }
    const { error } = await client.auth.updateUser({ password: data.get('password') });
    if (error) throw error;
    forms.reset.reset();
    history.replaceState(null, '', accountPage('login').href);
    signedOutMessage = 'Пароль обновлён. Войди с новым паролем.';
    const result = await client.auth.signOut();
    if (result.error) throw result.error;
    recovery = false;
  });

  bind(forms.profile, async data => {
    if (!activeUser || !ready) return;
    const user = activeUser;
    const displayName = data.get('display_name').trim();
    if (displayName.length < 2) {
      showMessage('Введи никнейм длиной от 2 символов.', true);
      forms.profile.elements.display_name.focus();
      return;
    }
    const updates = { display_name: displayName, roles: data.getAll('roles'), bio: data.get('bio').trim() };
    const username=data.get('handle').trim().replace(/^@/,'').toLowerCase();
    if(!/^[a-z0-9_]{3,24}$/.test(username))return showMessage('Username: 3–24 латинские буквы, цифры или _.',true);
    if(displayName.includes('@'))return showMessage('Укажи публичный никнейм без @ и почты.',true);
    const links=[];
    for(const [key,[title]] of networks){
      const value=data.get(key).trim();
      if(!value)continue;
      const link=community.social(value);
      if(link?.key!==key){
        fields[key].focus();
        return showMessage('Проверь ссылку на профиль '+title+'.',true);
      }
      if(key==='bandlink'){
        const result=await client.functions.invoke('verify-bandlink',{body:{url:link.href}});
        if(result.error||!result.data?.valid){
          fields[key].focus();
          return showMessage(result.data?.reason==='release'?'Нужна страница артиста BandLink, а не релиз.':'Не удалось подтвердить страницу артиста BandLink. Проверь ссылку или повтори позже.',true);
        }
      }
      links.push(link);
    }
    const file = data.get('avatar');
    let thumb=card?.avatar||null;
    if(file?.size || (!thumb && currentProfile.avatar_path)){
      try {
        const image=file?.size?file:(await client.storage.from('profile-avatars').download(currentProfile.avatar_path)).data;
        thumb=await community.thumbnail(image,160);
      } catch { return showMessage('Не удалось подготовить аватар. Выбери другое изображение.',true); }
    }
    if (file?.size) {
      if (!validAvatar(file)) {
        showMessage('Выбери JPG, PNG или WebP размером до 2 МБ.', true);
        edit.focus();
        return;
      }
      const path = user.id + '/avatar';
      const upload = await client.storage.from('profile-avatars').upload(path, file, {
        upsert: true, contentType: file.type, cacheControl: '60'
      });
      if (upload.error) throw upload.error;
      updates.avatar_path = path;
    }
    if (activeUser?.id !== user.id) return;
    const urls=links.map(x=>x.href);
    const {error}=await client.rpc('save_author',{
      p_name:displayName,p_roles:updates.roles,p_bio:updates.bio,p_path:updates.avatar_path||currentProfile.avatar_path||null,
      p_username:username,p_links:urls,p_avatar:thumb
    });
    if (error) throw error;
    if (activeUser?.id !== user.id) return;
    showCard({username,links:urls,avatar:thumb});
    currentProfile = { ...currentProfile, ...updates };
    remember(user, currentProfile);
    if (updates.avatar_path) {
      ++revision;
      if (savedPreview) URL.revokeObjectURL(savedPreview);
      savedPreview = photo = preview;
      preview = '';
      avatar.value = '';
    } else if (!photo) setAvatar(null, displayName);
    showMessage('Профиль сохранён.');
  });

  document.getElementById('signOut').addEventListener('click', async () => {
    if (busy) return;
    const button = document.getElementById('signOut');
    button.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      location.assign(authSite.href);
    } catch (error) {
      showMessage(errorMessage(error), true);
      button.disabled = false;
    }
  });
})();
