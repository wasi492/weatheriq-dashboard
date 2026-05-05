/* WeatherIQ Auth Module */
const Auth = {
  isLoggedIn: false,
  user: null,

  init() {
    const token = localStorage.getItem('wiq_token');
    if (token) {
      WeatherAPI.getMe().then(data => {
        this.user = data.user;
        this.isLoggedIn = true;
        this.updateUI();
      }).catch(() => {
        localStorage.removeItem('wiq_token');
        this.updateUI();
      });
    }
    this.bindEvents();
  },

  bindEvents() {
    document.getElementById('auth-btn').addEventListener('click', () => this.showModal());
    document.getElementById('auth-close-btn').addEventListener('click', () => this.hideModal());
    document.getElementById('auth-switch-btn').addEventListener('click', () => this.toggleMode());
    document.getElementById('auth-form').addEventListener('submit', (e) => this.handleSubmit(e));
    document.getElementById('logout-btn').addEventListener('click', () => this.logout());
    document.querySelector('#auth-modal .modal-backdrop').addEventListener('click', () => this.hideModal());
  },

  _isSignUp: false,

  showModal() {
    this._isSignUp = false;
    this._updateModalUI();
    document.getElementById('auth-modal').classList.remove('hidden');
  },

  hideModal() {
    document.getElementById('auth-modal').classList.add('hidden');
    document.getElementById('auth-form').reset();
  },

  toggleMode() {
    this._isSignUp = !this._isSignUp;
    this._updateModalUI();
  },

  _updateModalUI() {
    const title = document.getElementById('auth-modal-title');
    const submitBtn = document.getElementById('auth-submit-btn');
    const switchText = document.getElementById('auth-switch-text');
    const switchBtn = document.getElementById('auth-switch-btn');
    const usernameGroup = document.getElementById('auth-username-group');

    if (this._isSignUp) {
      title.textContent = 'Create Account';
      submitBtn.textContent = 'Sign Up';
      switchText.textContent = 'Already have an account?';
      switchBtn.textContent = 'Sign In';
      usernameGroup.classList.remove('hidden');
    } else {
      title.textContent = 'Sign In';
      submitBtn.textContent = 'Sign In';
      switchText.textContent = "Don't have an account?";
      switchBtn.textContent = 'Sign Up';
      usernameGroup.classList.add('hidden');
    }
  },

  async handleSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    const username = document.getElementById('auth-username').value;

    try {
      let data;
      if (this._isSignUp) {
        if (!username) { showToast('Username is required', 'error'); return; }
        data = await WeatherAPI.register(username, email, password);
      } else {
        data = await WeatherAPI.login(email, password);
      }
      localStorage.setItem('wiq_token', data.token);
      this.user = data.user;
      this.isLoggedIn = true;
      this.hideModal();
      this.updateUI();
      showToast(`Welcome${this._isSignUp ? '' : ' back'}, ${data.user.username}!`, 'success');
      if (typeof App !== 'undefined') App.loadUserData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  logout() {
    localStorage.removeItem('wiq_token');
    this.user = null;
    this.isLoggedIn = false;
    this.updateUI();
    showToast('Signed out', 'info');
    document.getElementById('user-section').classList.add('hidden');
  },

  updateUI() {
    const authBtn = document.getElementById('auth-btn');
    const userInfo = document.getElementById('user-info');
    const userName = document.getElementById('user-name');

    if (this.isLoggedIn && this.user) {
      authBtn.classList.add('hidden');
      userInfo.classList.remove('hidden');
      userName.textContent = this.user.username;
    } else {
      authBtn.classList.remove('hidden');
      userInfo.classList.add('hidden');
    }
  }
};
