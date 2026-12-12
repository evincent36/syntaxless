```mermaid
flowchart TB
    subgraph FD["Frameworks & Drivers (outermost)"]
        direction TB
        WEB["Web / UI"]
        DB["Database"]
        EXT["External APIs / Devices"]

        subgraph IA["Interface Adapters"]
            direction TB
            CTRL["Controllers"]
            PRES["Presenters"]
            GATE["Gateways / Repository Implementations"]

            subgraph UC["Application Business Rules (Use Cases)"]
                direction TB
                UCI["Use Case Interactors"]
                PORTS["Input / Output Ports<br/>(Interfaces)"]

                subgraph ENT["Enterprise Business Rules (Entities)"]
                    E1["Entities"]
                    E2["Value Objects &<br/>Domain Rules"]
                end
            end
        end
    end

    WEB --> CTRL
    CTRL --> PORTS
    PORTS --> UCI
    UCI --> E1
    UCI --> E2
    UCI --> PORTS
    PRES -.->|implements output port| PORTS
    GATE -.->|implements repository interface| PORTS
    DB --> GATE
    EXT --> GATE
    PRES --> WEB

    classDef entities fill:#fde68a,stroke:#b45309,color:#000
    classDef usecases fill:#fca5a5,stroke:#b91c1c,color:#000
    classDef adapters fill:#a7f3d0,stroke:#047857,color:#000
    classDef frameworks fill:#bfdbfe,stroke:#1d4ed8,color:#000
    class E1,E2 entities
    class UCI,PORTS usecases
    class CTRL,PRES,GATE adapters
    class WEB,DB,EXT frameworks
```
