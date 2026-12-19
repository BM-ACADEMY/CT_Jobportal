import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Modal, Input } from 'antd';
import { useAuth } from '@/context/AuthContext';

const API = import.meta.env.VITE_API_BASE_URL;

// Asks the team for a college student pack (POST /college/me/student-pack-request).
// No payment here: the team contacts the college with payment details and records the pack by hand.
const StudentPackRequestModal = ({ open, onClose, pack, onSent }) => {
  const auth = useAuth();
  const [packN, setPackN] = useState(1);
  const [packNote, setPackNote] = useState('');
  const [packBusy, setPackBusy] = useState(false);

  const sendPackRequest = async () => {
    setPackBusy(true);
    try {
      const token = auth?.token || localStorage.getItem('token');
      const r = await axios.post(`${API}/college/me/student-pack-request`, { packs: packN, note: packNote }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(r.data?.msg || 'Request sent');
      setPackNote('');
      onClose();
      onSent?.();
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Could not send the request');
    } finally { setPackBusy(false); }
  };

  return (
    <Modal open={open} onCancel={onClose} onOk={sendPackRequest} confirmLoading={packBusy} okText="Send request" title={`Add ${pack?.students || 250} students`}>
      <p style={{ marginBottom: 8 }}>Each pack adds {pack?.students} students for a year. Price: ₹{pack?.price?.toLocaleString('en-IN')} + 18% GST per pack. You can have up to {pack?.maxPacks} packs.</p>
      <p style={{ marginBottom: 4 }}>How many packs?</p>
      <select value={packN} onChange={e => setPackN(Number(e.target.value))} style={{ border: '1px solid #d9d9d9', padding: '6px 10px', marginBottom: 12 }}>
        {Array.from({ length: Math.max(1, (pack?.maxPacks || 2) - (pack?.havePacks || 0)) }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} pack{n > 1 ? 's' : ''}: ₹{(n * (pack?.price || 0) * 1.18).toLocaleString('en-IN', { maximumFractionDigits: 2 })} with GST</option>)}
      </select>
      <Input.TextArea value={packNote} onChange={e => setPackNote(e.target.value)} maxLength={300} rows={2} placeholder="Anything we should know (optional)" />
      <p style={{ marginTop: 8, fontSize: 12, color: '#64748b' }}>Our team will contact you within 24 hours with payment details. The students are added once payment is confirmed.</p>
    </Modal>
  );
};

export default StudentPackRequestModal;
