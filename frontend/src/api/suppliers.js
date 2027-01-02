import client from './client';

export const PRIMARY_SUPPLIER_META = {
  name: 'Singareni Collieries Company Limited',
  shortName: 'SCCL',
  roleLabel: 'Primary Supplier',
};

export const getSuppliers = (params) => {
  return client.get('/suppliers/', { params });
};

export const getSupplier = (id) => {
  return client.get(`/suppliers/${id}/`);
};

export const getPrimarySupplier = async () => {
  try {
    return await client.get('/suppliers/primary/');
  } catch (err) {
    if (err.response?.status === 404) {
      const listRes = await client.get('/suppliers/', { params: { is_active: '' } });
      const rows = listRes.data?.results || (Array.isArray(listRes.data) ? listRes.data : []);
      const existing = rows.find(
        (s) =>
          (s.name || '').toLowerCase().includes('singareni') ||
          (s.name || '').trim().toLowerCase() === 'sccl'
      );
      if (existing) {
        return getSupplier(existing.id);
      }
      return client.post('/suppliers/create/', {
        name: PRIMARY_SUPPLIER_META.name,
      });
    }
    throw err;
  }
};

export const createSupplier = (data) => {
  return client.post('/suppliers/create/', data);
};

export const updateSupplier = (id, data) => {
  return client.patch(`/suppliers/${id}/update/`, data);
};

export const updatePrimarySupplier = async (data, fallbackId = null) => {
  try {
    return await client.patch('/suppliers/primary/', data);
  } catch (err) {
    if (err.response?.status === 404 && fallbackId) {
      return updateSupplier(fallbackId, data);
    }
    throw err;
  }
};

export const deactivateSupplier = (id) => {
  return client.post(`/suppliers/${id}/deactivate/`);
};

export const reactivateSupplier = (id) => {
  return client.post(`/suppliers/${id}/reactivate/`);
};

export const getSupplierPurchaseSummary = (id) => {
  return client.get(`/suppliers/${id}/purchase-summary/`);
};
