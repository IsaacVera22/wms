import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import { clearLegacyToken, clearToken, getToken, setToken } from '../utils/authSession';
import AuthContext from './auth-context';

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const logout = useCallback(() => {
        clearToken();
        setUser(null);
    }, []);

    useEffect(() => {
        const fetchCurrentUser = async () => {
            clearLegacyToken();
            const token = getToken();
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
    }, [logout]);

    useEffect(() => {
        if (!user) return undefined;

        const manejarAntesDeCerrar = (evento) => {
            evento.preventDefault();
            evento.returnValue = '';
        };

        window.addEventListener('beforeunload', manejarAntesDeCerrar);
        return () => window.removeEventListener('beforeunload', manejarAntesDeCerrar);
    }, [user]);

    const login = async (username, password) => {
        const response = await api.post('/auth/login', { username, password });
        const { access_token, user: userData } = response.data;

        setToken(access_token);
        setUser(userData);
        return userData;
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};