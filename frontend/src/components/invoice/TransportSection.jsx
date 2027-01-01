import { Truck, User } from 'lucide-react';

/**
 * TransportSection — transport name and vehicle number.
 *
 * Props:
 *   data      { transport_name, vehicle_number }
 *   errors    { transport_name?, vehicle_number? }
 *   onChange  (fieldName, value) => void
 */
export default function TransportSection({ data, errors, onChange }) {
  return (
    <div className="invnew-card">
      <div className="invnew-card-header">
        <span className="invnew-card-title-group">
          <span className="invnew-card-icon"><Truck size={18} /></span>
          <span>Transport Information</span>
        </span>
      </div>

      <div className="invnew-grid-2">
        <div className="invnew-field">
          <label className="invnew-label" htmlFor="transport_name">
            Transporter Name
          </label>
          <div className="invnew-input-wrap">
            <span className="invnew-input-icon" aria-hidden="true">
              <User size={16} />
            </span>
            <input
              id="transport_name"
              name="transport_name"
              type="text"
              className={`invnew-input${errors.transport_name ? ' error' : ''}`}
              value={data.transport_name}
              onChange={(e) => onChange('transport_name', e.target.value)}
              placeholder="e.g. ABC Transport Co."
            />
          </div>
          {errors.transport_name && <p className="form-error">{errors.transport_name}</p>}
        </div>

        <div className="invnew-field">
          <label className="invnew-label" htmlFor="vehicle_number">
            Vehicle Number
          </label>
          <div className="invnew-input-wrap">
            <span className="invnew-input-icon" aria-hidden="true">
              <Truck size={16} />
            </span>
            <input
              id="vehicle_number"
              name="vehicle_number"
              type="text"
              className={`invnew-input${errors.vehicle_number ? ' error' : ''}`}
              value={data.vehicle_number}
              onChange={(e) => onChange('vehicle_number', e.target.value)}
              placeholder="e.g. AP 39 XX 1234"
            />
          </div>
          {errors.vehicle_number && <p className="form-error">{errors.vehicle_number}</p>}
        </div>
      </div>
    </div>
  );
}
