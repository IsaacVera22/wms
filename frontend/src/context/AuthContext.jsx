import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        const fetchCurrentUser = async () => {
            const token = localStorage.getItem('wms_token');
            if (token) {
                try {
                    const response = await api.get('/auth/me');
                    setUser(response.data);
                } catch (error) {
                    console.error('Sesion expirada o token invalido:', error);
                    logout();
                }
            }
            setLoading(false);
        };

        fetchCurrentUser();
    }, []);

    const login = async (username, password) => {
        const response = await api.post('/auth/login', { username, password });
        const { access_token, user: userData } = response.data;

        localStorage.setItem('wms_token', access_token);
        setUser(userData);
        return userData;
    };

    const logout = () => {
        localStorage.removeItem('wms_token');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);