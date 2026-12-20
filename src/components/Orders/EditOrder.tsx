import React, { useState } from "react";
import toast from "react-hot-toast";

const EditOrder = ({ order, toggleModal }: any) => {
  const [currentStatus, setCurrentStatus] = useState(order?.status);
  const handleChanege = (e: any) => {
    setCurrentStatus(e.target.value);
  };

  const handleSubmit = (e: any) => {
    e.preventDefault();

    if (!currentStatus) {
      toast.error("Silakan pilih status");
      return;
    }

    toggleModal(false);
  };

  return (
    <div className="w-full px-0 sm:px-2">
      <p className="pb-2 font-medium text-dark">Status Pesanan</p>
      <div className="w-full">
        <select
          className="w-full rounded-[10px] border border-gray-3 bg-gray-1 text-dark py-3.5 px-5 text-custom-sm"
          name="status"
          id="status"
          required
          onChange={handleChanege}
        >
          <option value="processing">Diproses</option>
          <option value="on-hold">Ditahan</option>
          <option value="delivered">Terkirim</option>
          <option value="cancelled">Dibatalkan</option>
        </select>

        <button
          className="mt-5 w-full rounded-[10px] border border-blue-1 bg-blue-1 text-white py-3.5 px-5 text-custom-sm bg-blue"
          onClick={handleSubmit}
        >
          Simpan Perubahan
        </button>
      </div>
    </div>
  );
};

export default EditOrder;
