Component({
  data: {
    selected: 0,
    cartCount: 0,
    safeAreaBottom: 0,
    list: [
      {
        pagePath: "/pages/home/index",
        text: "首页",
        iconPath: "/assets/icons/home.svg",
        selectedIconPath: "/assets/icons/home-active.svg"
      },
      {
        pagePath: "/pages/category/index",
        text: "分类",
        iconPath: "/assets/icons/category.svg",
        selectedIconPath: "/assets/icons/category-active.svg"
      },
      {
        pagePath: "/pages/cart/index",
        text: "购物车",
        iconPath: "/assets/icons/cart.svg",
        selectedIconPath: "/assets/icons/cart-active.svg"
      },
      {
        pagePath: "/pages/profile/index",
        text: "我的",
        iconPath: "/assets/icons/profile.svg",
        selectedIconPath: "/assets/icons/profile-active.svg"
      }
    ]
  },

  methods: {
    switchTab(e) {
      var url = e.currentTarget.dataset.path;
      wx.switchTab({ url: url });
    },

    updateCartBadge() {
      var app = getApp();
      var cart = app.globalData.cart || [];
      var count = cart.reduce(function (sum, item) {
        return sum + item.quantity;
      }, 0);
      this.setData({ cartCount: count });
    }
  },

  lifetimes: {
    attached() {
      try {
        var sys = wx.getSystemInfoSync();
        var safeBottom = sys.screenHeight - sys.safeArea.bottom;
        if (safeBottom > 0) {
          this.setData({ safeAreaBottom: safeBottom });
        }
      } catch (e) {
        // fallback to CSS env(safe-area-inset-bottom)
      }
    }
  }
});
