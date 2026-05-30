const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class APIResponse {
  constructor(success, data = null, error = null, status = null) {
    this.success = success;
    this.data = data;
    this.error = error;
    this.status = status;
  }
}

const getAuthToken = () => {
  try {
    return localStorage.getItem('token');
  } catch (e) {
    console.error('Failed to get token from localStorage:', e);
    return null;
  }
};

const setAuthToken = (token) => {
  try {
    if (token) {
      localStorage.setItem('token', token);
    }
  } catch (e) {
    console.error('Failed to set token in localStorage:', e);
  }
};

const removeAuthToken = () => {
  try {
    localStorage.removeItem('token');
  } catch (e) {
    console.error('Failed to remove token from localStorage:', e);
  }
};

const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (import.meta.env.MODE === 'development') {
    console.log(`[API Request] ${options.method || 'GET'} ${endpoint}`);
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });
    let data = null;
    const contentType = response.headers.get('content-type');
    
    if (contentType?.includes('application/json')) {
      try {
        data = await response.json();
      } catch (e) {
        console.error('Failed to parse JSON response:', e);
        data = null;
      }
    }
    if (response.status === 401) {
      removeAuthToken();
    
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
      
      return new APIResponse(
        false,
        null,
        'Session expired. Please login again.',
        401
      );
    }
    if (!response.ok) {
      const errorMessage = data?.message || `API error: ${response.status}`;
      
      if (import.meta.env.MODE === 'development') {
        console.error(`[API Error] ${response.status}: ${errorMessage}`);
      }
      
      return new APIResponse(false, null, errorMessage, response.status);
    }

    if (import.meta.env.MODE === 'development') {
      console.log(`[API Success] ${response.status}`);
    }

    return new APIResponse(true, data, null, response.status);

  } catch (error) {
    const errorMessage = error?.message || 'Network error. Please check your connection.';
    
    console.error(`[API Error] Request failed: ${endpoint}`, error);
    
    return new APIResponse(false, null, errorMessage, null);
  }
};
export const authAPI = {

  register: async (name, email, password) => {
    if (!name?.trim() || !email?.trim() || !password) {
      return new APIResponse(false, null, 'All fields are required');
    }
    
    const response = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
    });
    
    // Store token if registration successful
    if (response.success && response.data?.token) {
      setAuthToken(response.data.token);
    }
    
    return response;
  },
  login: async (email, password) => {
    if (!email?.trim() || !password) {
      return new APIResponse(false, null, 'Email and password are required');
    }
    
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });

    if (response.success && response.data?.token) {
      setAuthToken(response.data.token);
    }
    
    return response;
  },


  getCurrentUser: async () => {
    return apiRequest('/auth/me');
  },
  updateProfile: async (updates) => {
    if (!updates || typeof updates !== 'object') {
      return new APIResponse(false, null, 'Invalid update data');
    }
    
    return apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  logout: () => {
    removeAuthToken();
    window.location.href = '/login';
  },
  isAuthenticated: () => {
    return !!getAuthToken();
  },
};

export const vehiclesAPI = {
  getAllVehicles: async () => {
    return apiRequest('/vehicles');
  },
  getVehicleById: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Vehicle ID is required');
    }
    
    return apiRequest(`/vehicles/${id}`);
  },
  createVehicle: async (vehicleData) => {
    if (!vehicleData || typeof vehicleData !== 'object') {
      return new APIResponse(false, null, 'Invalid vehicle data');
    }
    
    const { name, type, pricePerHour } = vehicleData;
    
    if (!name?.trim() || !type || !pricePerHour) {
      return new APIResponse(false, null, 'Name, type, and price are required');
    }
    
    return apiRequest('/vehicles', {
      method: 'POST',
      body: JSON.stringify(vehicleData),
    });
  },
  updateVehicle: async (id, updates) => {
    if (!id) {
      return new APIResponse(false, null, 'Vehicle ID is required');
    }
    
    if (!updates || typeof updates !== 'object') {
      return new APIResponse(false, null, 'Invalid update data');
    }
    
    return apiRequest(`/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },
  deleteVehicle: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Vehicle ID is required');
    }
    
    return apiRequest(`/vehicles/${id}`, {
      method: 'DELETE',
    });
  },
  checkAvailability: async (id, startDate, endDate) => {
    if (!id || !startDate || !endDate) {
      return new APIResponse(false, null, 'Vehicle ID and dates are required');
    }
    
    const query = `start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`;
    return apiRequest(`/vehicles/${id}/availability?${query}`);
  },
};
export const bookingsAPI = {
  getUserBookings: async () => {
    return apiRequest('/bookings');
  },
  getBookingById: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Booking ID is required');
    }
    
    return apiRequest(`/bookings/${id}`);
  },
  createBooking: async (bookingData) => {
    if (!bookingData || typeof bookingData !== 'object') {
      return new APIResponse(false, null, 'Invalid booking data');
    }
    
    const { vehicleId, startDate, endDate } = bookingData;
    
    if (!vehicleId || !startDate || !endDate) {
      return new APIResponse(false, null, 'Vehicle ID and dates are required');
    }
    
    return apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
  },

  updateBooking: async (id, updates) => {
    if (!id) {
      return new APIResponse(false, null, 'Booking ID is required');
    }
    
    if (!updates || typeof updates !== 'object') {
      return new APIResponse(false, null, 'Invalid update data');
    }
    
    return apiRequest(`/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },
  cancelBooking: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Booking ID is required');
    }
    
    return apiRequest(`/bookings/${id}`, {
      method: 'DELETE',
    });
  },
};

export const paymentsAPI = {
  getUserPayments: async () => {
    return apiRequest('/payments');
  },
  getPaymentById: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Payment ID is required');
    }
    
    return apiRequest(`/payments/${id}`);
  },
  createPayment: async (paymentData) => {
    if (!paymentData || typeof paymentData !== 'object') {
      return new APIResponse(false, null, 'Invalid payment data');
    }
    
    const { bookingId, amount } = paymentData;
    
    if (!bookingId || !amount) {
      return new APIResponse(false, null, 'Booking ID and amount are required');
    }
    
    return apiRequest('/payments', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },

  getPaymentStatus: async (id) => {
    if (!id) {
      return new APIResponse(false, null, 'Payment ID is required');
    }
    
    return apiRequest(`/payments/${id}/status`);
  },
};
export const handleAPIError = (error) => {
  if (!error) {
    return 'An unknown error occurred';
  }

  // If it's an APIResponse object
  if (error instanceof APIResponse) {
    return error.error || 'An unknown error occurred';
  }

  // If it's a string
  if (typeof error === 'string') {
    return error;
  }

  // If it has a message property
  if (error.message) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
};

/**
 * Get formatted error message for display
 * @param {any} error - Error from API response
 * @returns {string} Formatted error message
 */
export const getErrorMessage = (error) => {
  const message = handleAPIError(error);
  
  // Network errors
  if (message.includes('Network') || message.includes('Failed to fetch')) {
    return 'Unable to connect to server. Please check your connection.';
  }
  
  // Auth errors
  if (message.includes('401') || message.includes('Unauthorized')) {
    return 'Your session has expired. Please login again.';
  }
  
  // Not found
  if (message.includes('404') || message.includes('not found')) {
    return 'The requested resource was not found.';
  }
  
  // Server errors
  if (message.includes('500') || message.includes('Server error')) {
    return 'Server error. Please try again later.';
  }
  
  return message;
};

// Export everything as default object for convenience
export default {
  authAPI,
  vehiclesAPI,
  bookingsAPI,
  paymentsAPI,
  apiRequest,
  handleAPIError,
  getErrorMessage,
  getAuthToken,
  setAuthToken,
  removeAuthToken,
};