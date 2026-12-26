import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../hooks/useCart';
import { authService } from '../services/authService';
import { orderService } from '../services/orderService';
import SymbioteToggle from '../components/ui/SymbioteToggle/SymbioteToggle';
import IndianPhoneInput from '../components/ui/IndianPhoneInput/IndianPhoneInput';
import LocationSelectors from '../components/ui/LocationSelectors/LocationSelectors';
import { validateIndianPhone } from '../utils/phoneHelpers';
import { validateLocationSelection } from '../utils/locationHelpers';

const TABS = ['overview', 'orders', 'wishlist', 'addresses', 'settings'];

const EMPTY_ADDRESS = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  state: '',
  district: '',
  city: '',
  pincode: '',
  isDefault: false,
};

const Profile = () => {
  const { user, logout, updateUser } = useAuth();
  const { wishlist } = useWishlist();
  const { itemCount } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'overview';
  const [orders, setOrders] = useState([]);
  const [settingsForm, setSettingsForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [saved, setSaved] = useState(false);
  const [settingsWarning, setSettingsWarning] = useState('');
  const [settingsPhoneError, setSettingsPhoneError] = useState('');
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [addressPhoneError, setAddressPhoneError] = useState('');
  const [addressLocationError, setAddressLocationError] = useState('');
  const [addressLocationManual, setAddressLocationManual] = useState(false);
  const [addingAddress, setAddingAddress] = useState(false);

  useEffect(() => {
    setSettingsForm({
      name: user?.name || '',
      phone: user?.phone || '',
    });
  }, [user]);

  useEffect(() => {
    orderService.getMyOrders().then(setOrders).catch(() => setOrders([]));
  }, []);

  const initials = user?.name
    ?.split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSettingsSave = async (e) => {
    e.preventDefault();
    setSettingsWarning('');
    setSettingsPhoneError('');
    const phoneCheck = validateIndianPhone(settingsForm.phone, {
      required: false,
      existingValue: user?.phone || '',
      allowUnchangedLegacy: true,
    });
    if (!phoneCheck.valid) {
      setSettingsPhoneError(phoneCheck.error);
      return;
    }
    try {
      const updated = await authService.updateProfile({
        name: settingsForm.name,
        phone: phoneCheck.value,
      });
      const { authDisplayNameSynced, authSyncWarning, ...profileData } = updated || {};
      updateUser(profileData);
      if (authDisplayNameSynced === false && authSyncWarning) {
        setSaved(false);
        setSettingsWarning(authSyncWarning);
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch (err) {
      alert(err.message || 'Could not update profile');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setAddressPhoneError('');
    setAddressLocationError('');

    const phoneCheck = validateIndianPhone(addressForm.phone, { required: true });
    if (!phoneCheck.valid) {
      setAddressPhoneError(phoneCheck.error);
      return;
    }

    const locCheck = validateLocationSelection({
      state: addressForm.state,
      district: addressForm.district,
      city: addressForm.city,
      manual: addressLocationManual,
    });
    if (!locCheck.valid) {
      setAddressLocationError(locCheck.error);
      return;
    }

    setAddingAddress(true);
    try {
      // Omit `district` from Firestore payload to stay strictly within deployed firestore.rules allowedKeys.
      const { district: _district, ...firestoreAddress } = addressForm;
      const addresses = await authService.addAddress({
        ...firestoreAddress,
        phone: phoneCheck.value,
      });
      updateUser({ addresses });
      setAddressForm(EMPTY_ADDRESS);
      setAddressLocationManual(false);
    } catch (err) {
      alert(err.message || 'Could not save address');
    } finally {
      setAddingAddress(false);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    try {
      const addresses = await authService.deleteAddress(addressId);
      updateUser({ addresses });
    } catch (err) {
      alert(err.message || 'Could not delete address');
    }
  };

  const validWishlist = wishlist.filter((item) => Boolean(item?.product));
  const addresses = Array.isArray(user?.addresses) ? user.addresses : [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8">
      <aside className="sym-panel p-6 h-fit">
        <div className="w-[72px] h-[72px] bg-sym-forest border-2 border-sym-crimson flex items-center justify-center font-display text-3xl tracking-wider text-sym-ink mx-auto mb-4">
          {initials || 'AX'}
        </div>
        <div className="text-center font-display text-2xl tracking-wider mb-1 truncate">{user?.name}</div>
        <div className="text-center font-mono text-[10px] text-sym-muted mb-6 truncate">{user?.email}</div>
        <nav className="flex flex-col gap-1 border-t border-white/10 pt-4">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSearchParams({ tab: t })}
              className={`text-left font-mono text-[11px] uppercase tracking-[0.14em] px-3 py-2.5 transition-colors border-l-2 ${
                tab === t
                  ? 'text-sym-ink border-sym-crimson bg-sym-forest/30 font-bold'
                  : 'text-sym-muted border-transparent hover:text-sym-ink hover:bg-white/5'
              }`}
            >
              {t}
            </button>
          ))}
          <button
            type="button"
            onClick={logout}
            className="text-left font-mono text-[11px] uppercase tracking-[0.14em] px-3 py-2.5 text-sym-crimson hover:bg-sym-crimson/15 mt-4 border-t border-white/10 pt-4"
          >
            Sign Out
          </button>
        </nav>
      </aside>

      <div className="sym-panel-gloss sym-corner-marks p-6 sm:p-8 min-w-0">
        {tab === 'overview' && (
          <div>
            <div className="eyebrow mb-2">My Account</div>
            <h1 className="font-display text-4xl sm:text-5xl tracking-wider mb-8">
              Welcome, {user?.name?.split(' ')[0]}
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-white/15 border border-white/15">
              <Stat value={itemCount} label="Bag Items" />
              <Stat value={validWishlist.length} label="Wishlisted" />
              <Stat value={orders.length} label="Orders" />
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div>
            <div className="eyebrow mb-2">Order History</div>
            <h2 className="font-display text-4xl tracking-wider mb-8">My Orders</h2>
            {orders.length === 0 ? (
              <div className="text-center py-14 text-sym-muted">
                <p className="text-sm mb-5">No orders yet</p>
                <Link to="/shop" className="btn-primary">Shop Now</Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {orders.map((o) => (
                  <Link
                    to={`/orders/${o._id}`}
                    key={o._id}
                    className="sym-panel p-5 flex justify-between items-center flex-wrap gap-3 hover:border-sym-forest transition-colors"
                  >
                    <div>
                      <div className="font-mono font-bold text-sm">{o.orderNumber}</div>
                      <div className="font-mono text-[11px] text-sym-muted mt-1">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#7cc09e]">
                      ₹{Number(o.totalPrice || 0).toLocaleString('en-IN')}
                    </div>
                    <span className={`sym-badge ${o.status === 'cancelled' ? 'sym-badge-crimson' : 'sym-badge-forest'}`}>
                      {o.status.replace('_', ' ')}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            <div className="eyebrow mb-2">Saved Items</div>
            <h2 className="font-display text-4xl tracking-wider mb-8">Wishlist</h2>
            {validWishlist.length === 0 ? (
              <p className="text-sm text-sym-muted">Nothing wishlisted yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {validWishlist.map((item) => (
                  <div key={item._id || item.product._id} className="flex items-center gap-4 border-b border-white/10 pb-4">
                    <div className="w-14 h-[68px] bg-sym-ink border border-white/15 overflow-hidden shrink-0">
                      {item.product.images?.[0]?.url && (
                        <img
                          src={item.product.images[0].url}
                          alt={item.product.name}
                          className="w-full h-full object-contain p-1"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/product/${item.product.slug || item.product._id}`}
                        className="text-sm font-semibold hover:text-[#7cc09e] truncate block"
                      >
                        {item.product.name}
                      </Link>
                      <div className="font-mono text-sm text-[#7cc09e] mt-1">
                        ₹{Number(item.product.price || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div>
            <div className="eyebrow mb-2">Saved Addresses</div>
            <h2 className="font-display text-4xl tracking-wider mb-8">Addresses</h2>

            {addresses.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4 mb-8">
                {addresses.map((addr, idx) => {
                  const addrId = addr.id || addr._id;
                  return (
                    <div key={addrId || idx} className="sym-panel p-4">
                      <div className="flex justify-between items-center mb-2 gap-2">
                        <span className={`sym-badge ${addr.isDefault ? 'sym-badge-forest' : 'sym-badge-neutral'}`}>
                          {addr.label || 'Home'} {addr.isDefault ? '· Default' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addrId)}
                          className="font-mono text-[10px] uppercase tracking-wider text-sym-crimson hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                      <p className="font-semibold text-sm">{addr.fullName}</p>
                      <p className="text-xs text-sym-muted mt-1">{addr.phone}</p>
                      <p className="text-xs text-sym-muted mt-1">
                        {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}
                      </p>
                      <p className="text-xs text-sym-muted">
                        {addr.city}, {addr.state} - {addr.pincode}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddAddress} className="max-w-lg space-y-3 border-t border-white/15 pt-6">
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4">
                Add New Address
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  placeholder="Label (Home, Office)"
                  aria-label="Address label"
                  value={addressForm.label}
                  onChange={(e) => setAddressForm((f) => ({ ...f, label: e.target.value }))}
                  className="sym-input"
                />
                <input
                  required
                  placeholder="Full Name"
                  aria-label="Full name"
                  value={addressForm.fullName}
                  onChange={(e) => setAddressForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="sym-input"
                />
              </div>
              <IndianPhoneInput
                id="addr-phone"
                name="phone"
                label="Mobile Number"
                required
                value={addressForm.phone}
                onChange={(phone) => {
                  setAddressPhoneError('');
                  setAddressForm((f) => ({ ...f, phone }));
                }}
                error={addressPhoneError}
              />
              <input
                required
                placeholder="Address Line 1"
                aria-label="Address line 1"
                value={addressForm.line1}
                onChange={(e) => setAddressForm((f) => ({ ...f, line1: e.target.value }))}
                className="sym-input"
              />
              <input
                placeholder="Address Line 2 (Optional)"
                aria-label="Address line 2"
                value={addressForm.line2}
                onChange={(e) => setAddressForm((f) => ({ ...f, line2: e.target.value }))}
                className="sym-input"
              />
              <LocationSelectors
                idPrefix="addr"
                state={addressForm.state}
                district={addressForm.district}
                city={addressForm.city}
                manual={addressLocationManual}
                error={addressLocationError}
                required
                onChange={({ state, district, city, manual }) => {
                  setAddressLocationError('');
                  setAddressLocationManual(Boolean(manual));
                  setAddressForm((f) => ({ ...f, state, district, city }));
                }}
              />
              <div className="max-w-[200px]">
                <label className="sym-label" htmlFor="addr-pincode">Pincode</label>
                <input
                  id="addr-pincode"
                  required
                  placeholder="Pincode"
                  aria-label="Pincode"
                  value={addressForm.pincode}
                  onChange={(e) => setAddressForm((f) => ({ ...f, pincode: e.target.value }))}
                  className="sym-input"
                />
              </div>

              <div className="pt-2 pb-1">
                <SymbioteToggle
                  id="addr-default-toggle"
                  checked={addressForm.isDefault}
                  onChange={(next) => setAddressForm((f) => ({ ...f, isDefault: next }))}
                  label="Set as default address"
                  size="sm"
                />
              </div>

              <button type="submit" disabled={addingAddress} className="btn-primary mt-2">
                {addingAddress ? 'Saving...' : 'Save Address →'}
              </button>
            </form>
          </div>
        )}

        {tab === 'settings' && (
          <div>
            <div className="eyebrow mb-2">Account Settings</div>
            <h2 className="font-display text-4xl tracking-wider mb-8">Settings</h2>
            {settingsWarning && (
              <div role="alert" className="sym-badge sym-badge-crimson w-full max-w-sm justify-start py-2 px-3 mb-5 normal-case tracking-normal text-xs leading-relaxed">
                {settingsWarning}
              </div>
            )}
            <form onSubmit={handleSettingsSave} className="max-w-sm">
              <div className="mb-4">
                <label className="sym-label" htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  value={settingsForm.name}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, name: e.target.value }))}
                  className="sym-input"
                />
              </div>
              <IndianPhoneInput
                id="profile-phone"
                name="phone"
                label="Mobile Number"
                value={settingsForm.phone}
                existingValue={user?.phone || ''}
                allowUnchangedLegacy
                onChange={(phone) => {
                  setSettingsPhoneError('');
                  setSettingsForm((f) => ({ ...f, phone }));
                }}
                error={settingsPhoneError}
              />
              <button type="submit" className="btn-primary">
                {saved ? 'Saved ✓' : 'Save Changes →'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

const Stat = ({ value, label }) => (
  <div className="bg-sym-void p-7 text-center">
    <div className="font-display text-5xl text-[#7cc09e] mb-1">{value}</div>
    <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-sym-muted">{label}</div>
  </div>
);

export default Profile;
