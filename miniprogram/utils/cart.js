/**
 * Cart management utility
 * Dual-layer architecture: in-memory globalData for instant UI + cloud DB for persistence
 */

var cloudData = require('./cloud-data');

var _cloudLoaded = false;

function _getApp() {
  return getApp();
}

function _getCart() {
  return _getApp().globalData.cart || [];
}

function _setCart(cart) {
  _getApp().globalData.cart = cart;
}

function _generateCartItemId(product) {
  if (product.variantPath && product.variantPath.length > 0) {
    var pathIds = product.variantPath.map(function(v) { return v.id; });
    return product.id + '-' + pathIds.join('-');
  }
  if (product.selectedVariant) {
    return product.id + '-' + (product.selectedVariant.id || product.selectedVariant.name);
  }
  return String(product.id);
}

function loadCartFromCloud() {
  return cloudData.getCartItems().then(function (items) {
    var cart = items.map(function (doc) {
      return {
        _id: doc.productId,
        id: doc.productNumId,
        name: doc.name,
        price: doc.price,
        category: doc.category,
        image: doc.image,
        variant: doc.variant,
        variantPath: doc.variantPath,
        variantLabel: doc.variantLabel,
        cartItemId: doc.cartItemId,
        quantity: doc.quantity,
      };
    });
    _setCart(cart);
    _cloudLoaded = true;
    return cart;
  }).catch(function (err) {
    console.warn('[cart] loadCartFromCloud failed:', err);
    _cloudLoaded = true;
    return _getCart();
  });
}

function isCloudLoaded() {
  return _cloudLoaded;
}

function addToCart(product) {
  var cart = _getCart();
  var cartItemId = _generateCartItemId(product);
  var existingIndex = -1;

  for (var i = 0; i < cart.length; i++) {
    if (cart[i].cartItemId === cartItemId) {
      existingIndex = i;
      break;
    }
  }

  var priceToUse = product.price;
  var variantPath = null;
  var variantLabel = '';

  if (product.variantPath && product.variantPath.length > 0) {
    var leaf = product.variantPath[product.variantPath.length - 1];
    priceToUse = leaf.price || product.price;
    variantPath = product.variantPath;
    variantLabel = product.variantPath.map(function(v) { return v.name; }).join(' / ');
  } else if (product.selectedVariant) {
    priceToUse = product.selectedVariant.price || product.price;
    variantPath = [product.selectedVariant];
    variantLabel = product.selectedVariant.name;
  }

  if (existingIndex >= 0) {
    cart[existingIndex].quantity += 1;
  } else {
    cart.push({
      _id: product._id || '',
      id: product.id,
      name: product.name,
      price: priceToUse,
      category: product.category,
      image: product.image,
      variant: product.selectedVariant || (variantPath ? variantPath[variantPath.length - 1] : null),
      variantPath: variantPath,
      variantLabel: variantLabel,
      cartItemId: cartItemId,
      quantity: 1,
    });
  }

  _setCart(cart);

  var syncItem = {
    _id: product._id || '',
    id: product.id,
    name: product.name,
    price: priceToUse,
    category: product.category,
    image: product.image,
    variant: product.selectedVariant || (variantPath ? variantPath[variantPath.length - 1] : null),
    variantPath: variantPath,
    variantLabel: variantLabel,
    cartItemId: cartItemId,
    quantity: 1,
  };
  cloudData.upsertCartItem(syncItem);

  return cart;
}

function removeFromCart(cartItemId) {
  var cart = _getCart().filter(function(item) {
    return item.cartItemId !== cartItemId;
  });
  _setCart(cart);

  cloudData.removeCartItem(cartItemId);

  return cart;
}

function updateQuantity(cartItemId, quantity) {
  if (quantity <= 0) {
    return removeFromCart(cartItemId);
  }

  var cart = _getCart().map(function(item) {
    if (item.cartItemId === cartItemId) {
      return Object.assign({}, item, { quantity: quantity });
    }
    return item;
  });

  _setCart(cart);

  cloudData.updateCartItemQty(cartItemId, quantity);

  return cart;
}

function clearCart() {
  _setCart([]);

  cloudData.clearCartItems();

  return [];
}

function getCart() {
  return _getCart();
}

function getTotalItems() {
  return _getCart().reduce(function(sum, item) {
    return sum + item.quantity;
  }, 0);
}

function getTotalPrice() {
  return _getCart().reduce(function(sum, item) {
    return sum + item.price * item.quantity;
  }, 0);
}

function resetForLogout() {
  _getApp().globalData.cart = [];
  _cloudLoaded = false;
}

module.exports = {
  addToCart: addToCart,
  removeFromCart: removeFromCart,
  updateQuantity: updateQuantity,
  clearCart: clearCart,
  getCart: getCart,
  getTotalItems: getTotalItems,
  getTotalPrice: getTotalPrice,
  loadCartFromCloud: loadCartFromCloud,
  isCloudLoaded: isCloudLoaded,
  resetForLogout: resetForLogout,
};
