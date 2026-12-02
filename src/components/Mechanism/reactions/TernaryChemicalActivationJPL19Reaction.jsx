import { useState } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { Button } from '../../ui/button'
import { parseReactionString } from './reactionUtils'
import { FIELD_LABEL, TEXT_INPUT } from '../fieldStyles'
import { PARAMETER_GRID, ParameterRow } from '../ParameterRow'
import { ReactionEquation } from '../ReactionEquation'
import { ReactionDocsLink } from '../ReactionDocsLink'

const TYPE = 'TERNARY_CHEMICAL_ACTIVATION_JPL19'

export function TernaryChemicalActivationJPL19ReactionForm({ onAddReaction, parameters = [] }) {
  const [reactants, setReactants] = useState('')
  const [products, setProducts] = useState('')
  const [values, setValues] = useState({})
  const [error, setError] = useState(null)

  const showError = (message) => {
    setError(message)
    setTimeout(() => setError(null), 3000)
  }

  const handleAdd = () => {
    if (!reactants.trim()) return showError('Please enter reactants')
    if (!products.trim()) return showError('Please enter products')

    const rateParameters = {}
    for (const [key, raw] of Object.entries(values)) {
      if (!raw.trim()) continue
      const value = parseFloat(raw)
      if (Number.isNaN(value)) {
        return showError('All kinetic parameters must be valid numbers when provided')
      }
      rateParameters[key] = value
    }

    const newReaction = {
      id: uuidv4(),
      type: TYPE,
      'gas phase': 'gas',
      reactants: parseReactionString(reactants),
      products: parseReactionString(products),
      ...rateParameters,
    }

    // Keep the values when the add fails, so the user can fix them.
    if (!onAddReaction(newReaction)) return

    setReactants('')
    setProducts('')
    setValues({})
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="bg-red-900/20 backdrop-blur-lg border border-red-400/30 text-red-700 dark:text-danger px-3 py-2 rounded text-xs">
          {error}
        </div>
      )}

      <div>
        <label className={FIELD_LABEL}>Reactants</label>
        <input
          type="text"
          value={reactants}
          onChange={(e) => setReactants(e.target.value)}
          placeholder="CO + OH"
          className={TEXT_INPUT.replace('text-center', 'text-left')}
        />
      </div>

      <div>
        <label className={FIELD_LABEL}>Products</label>
        <input
          type="text"
          value={products}
          onChange={(e) => setProducts(e.target.value)}
          placeholder="CO2 + HO2"
          className={TEXT_INPUT.replace('text-center', 'text-left')}
        />
      </div>

      <ReactionEquation type={TYPE} />

      <div className={PARAMETER_GRID}>
        {parameters.map(({ key, ...parameter }) => (
          <ParameterRow
            key={key}
            symbol={key}
            {...parameter}
            value={values[key] ?? ''}
            onChange={(value) => setValues((current) => ({ ...current, [key]: value }))}
          />
        ))}
      </div>

      <ReactionDocsLink type={TYPE} />

      <div className="pt-8 flex justify-center">
        <Button
          onClick={handleAdd}
          variant="assistSecondary"
          className="h-11 px-8 text-base rounded-lg bg-assist-secondary text-assist-secondary-foreground hover:bg-assist-secondary-hover"
        >
          Add Reaction
        </Button>
      </div>
    </div>
  )
}
