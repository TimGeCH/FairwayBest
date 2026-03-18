/**
 * Cart management utility
 * Supports main products + component accessories + assembly fees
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

function _generateCartItemId(product, components) {
  var variantKey = product.selectedVariant
    ? product.selectedVariant.variantId || product.selectedVariant.name
    : 'no-variant';

  var componentKey = '';
  if (components && components.length > 0) {
    componentKey = components
      .map(function (c) {
        var asmKey = c.assemblySelected ? 'asm' : 'no-asm';
        var cVariant = c.variant ? (c.variant.variantId || c.variant.name) : 'nv';
        return c.slotKey + ':' + c.productId + ':' + cVariant + ':' + asmKey;
      })
      .sort()
      .join('|');
  }

  return product.id + '_' + variantKey + (componentKey ? '_' + componentKey : '');
}

function _calcLineTotal(item) {
  var mainPrice = item.variant ? item.variant.price : item.price;
  var total = mainPrice * item.quantity;

  if (item.components && item.components.length > 0) {
    item.components.forEach(function (comp) {
      var compPrice = comp.variant ? comp.variant.price : comp.price;
      total += compPrice * (comp.quantity || 1);
      if (comp.assemblySelected && comp.assemblyFee) {
        total += comp.assemblyFee;
      }
    });
  }

  return total;
}

function addToCart(product, components) {
  var cart = _getCart();
  var cartComponents = (components || []).map(function (c) {
    return {
      slotKey: c.slotKey || '',
      slotLabel: c.slotLabel || '',
      productId: c._id || c.productId,
      productNumId: c.id || c.productNumId,
      name: c.name,
      brand: c.brand || '',
      productType: c.productType || '',
      image: c.image || '',
      price: c.price || 0,
      quantity: c.quantity || 1,
      variant: c.selectedVariant || c.variant || null,
      assemblySelected: Boolean(c.assemblySelected),
      assemblyFee: c.assemblyFee || 0,
      assemblyLabel: c.assemblyLabel || '',
    };
  });

  var cartItemId = _generateCartItemId(product, cartComponents);
  var existingIndex = -1;

  for (var i = 0; i < cart.length; i++) {
    if (cart[i].cartItemId === cartItemId) {
      existingIndex = i;
      break;
    }
  }

  var priceToUse = product.selectedVariant
    ? product.selectedVariant.price
    : product.price;

  if (existingIndex >= 0) {
    cart[existingIndex].quantity += 1;
    cart[existingIndex].lineTotal = _calcLineTotal(cart[existingIndex]);
  } else {
    var newItem = {
      cartItemId: cartItemId,
      productId: product._id || '',
      productNumId: product.id,
      name: product.name,
      brand: product.brand || '',
      productType: product.productType || '',
      price: priceToUse,
      category: product.category || '',
      image: product.image || '',
      variant: product.selectedVariant || null,
      quantity: 1,
      components: cartComponents,
      lineTotal: 0,
    };
    newItem.lineTotal = _calcLineTotal(newItem);
    cart.push(newItem);
  }

  _setCart(cart);
  return cart;
}

function removeFromCart(cartItemId) {
  var cart = _getCart().filter(function (item) {
    return item.cartItemId !== cartItemId;
  });
  _setCart(cart);
  return cart;
}

function updateQuantity(cartItemId, quantity) {
  if (quantity <= 0) {
    return removeFromCart(cartItemId);
  }

  var cart = _getCart().map(function (item) {
    if (item.cartItemId === cartItemId) {
      var updated = Object.assign({}, item, { quantity: quantity });
      updated.lineTotal = _calcLineTotal(updated);
      return updated;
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
  return _getCart().reduce(function (sum, item) {
    return sum + item.quantity;
  }, 0);
}

function getTotalPrice() {
  return _getCart().reduce(function (sum, item) {
    return sum + (item.lineTotal || item.price * item.quantity);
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
