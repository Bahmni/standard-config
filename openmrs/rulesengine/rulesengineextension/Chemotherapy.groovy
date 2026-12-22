package org.openmrs.module.rulesengine.rule;

import org.openmrs.module.rulesengine.domain.DosageRequest;
import org.openmrs.module.rulesengine.domain.Dose;
import org.openmrs.module.rulesengine.domain.RuleName;

// Same as the built-in "mg/m2" rule: dose = base dose x body surface area (from height, weight and age).
// It only gives chemotherapy prescribing its own name in the Rule dropdown.
@RuleName(name = "Chemotherapy")
public class Chemotherapy implements DosageRule {

    public Dose calculateDose(DosageRequest request) throws Exception {
        return new BSABasedDosageRule().calculateDose(request);
    }
}
