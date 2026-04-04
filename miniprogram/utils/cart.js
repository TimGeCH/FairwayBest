/**
 * Cart management utility
 * Centralized cart operations using app.globalData as store
 */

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
  return cart;
}

function removeFromCart(cartItemId) {
  var cart = _getCart().filter(function(item) {
    return item.cartItemId !== cartItemId;
  });
  _setCart(cart);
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
  return cart;
}

function clearCart() {
  _setCart([]);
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

module.exports = {
  addToCart: addToCart,
  removeFromCart: removeFromCart,
  updateQuantity: updateQuantity,
  clearCart: clearCart,
  getCart: getCart,
  getTotalItems: getTotalItems,
  getTotalPrice: getTotalPrice,
};
